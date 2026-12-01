package main

import (
	"bytes"
	"embed"
	"fmt"
	"hash/fnv"
	"html/template"
	"io/fs"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/extension"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
	"github.com/yuin/goldmark/util"
)

//go:embed layout.html
var layoutHTML string

// assets holds the stylesheet, the Inter font (with its OFL license) and
// the badge, served at /_assets/. The look follows Kanji Nexus.
//
//go:embed assets
var assets embed.FS

var layout = template.Must(template.New("layout").Parse(layoutHTML))

// sectionOrder fixes the sidebar order of docs/ subdirectories; others
// follow alphabetically.
var sectionOrder = []string{"guides", "reference", "development", "decisions"}

var sectionTitles = map[string]string{
	"guides":      "Guides",
	"reference":   "Reference",
	"development": "Development",
	"decisions":   "Decisions",
}

// staticDirs are repository folders served as they are under /<name>/: the
// playground and the modules it imports, so the playground runs on the site.
var staticDirs = []string{"playground", "modules"}

type site struct {
	dir   string // docs/
	repo  string // repository root, holding CHANGELOG.md and staticDirs
	md    goldmark.Markdown
	start int64

	mu       sync.Mutex
	buildErr string
}

// page is one Markdown file. Every URL ends in "/" (docs/a/b.md is
// /a/b/, docs/a/index.md is /a/), so an export can store each page as
// <url>/index.html and any static host serves it.
type page struct {
	URL     string // site URL
	File    string // path on disk
	Rel     string // path relative to the docs dir, e.g. "guides/adding-to-an-app.md"
	Title   string
	Section string
	Source  string // repository path, shown under the page
}

type navItem struct {
	Title, URL string
	Active     bool
}

type navSection struct {
	Title string
	Items []navItem
}

type view struct {
	AssetVersion string // busts browser and CDN caches after a rebuild or deploy
	VersionLabel string // "0.1.0 alpha (build 1dfb4b8, 2026-12-01)"
	Live         bool   // dev server: live reload and build-error banner
	Title        string
	Nav          []navSection
	Content      template.HTML
	Token        string
	BuildErr     string
	Source       string
}

// content is what renderHTML needs to produce one page.
type content struct {
	Title, URL string
	Markdown   []byte
	Source     string // shown as "Source: ..." under hand-written pages
	PageDir    string // docs-relative directory of the source file, for resolving relative links
}

func newSite(dir string) *site {
	return &site{
		dir:   dir,
		repo:  filepath.Join(dir, ".."),
		start: time.Now().UnixNano(),
		md: goldmark.New(
			goldmark.WithExtensions(extension.GFM),
			goldmark.WithParserOptions(
				parser.WithAutoHeadingID(),
				parser.WithASTTransformers(util.Prioritized(mdLinks{}, 100)),
			),
		),
	}
}

func (s *site) setBuildErr(msg string) {
	s.mu.Lock()
	s.buildErr = msg
	s.mu.Unlock()
}

func (s *site) getBuildErr() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.buildErr
}

func (s *site) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	p := r.URL.Path
	switch {
	case p == "/_reload":
		w.Header().Set("Cache-Control", "no-store")
		fmt.Fprint(w, s.token())
	case strings.HasPrefix(p, "/_assets/"):
		sub, _ := fs.Sub(assets, "assets")
		w.Header().Set("Cache-Control", "no-cache")
		http.StripPrefix("/_assets/", http.FileServer(http.FS(sub))).ServeHTTP(w, r)
	default:
		s.serveContent(w, r)
	}
}

func (s *site) serveContent(w http.ResponseWriter, r *http.Request) {
	all, pages, err := s.contents()
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	p := r.URL.Path
	for _, c := range all {
		switch p {
		case c.URL:
			s.serve(w, http.StatusOK, c, pages)
			return
		case strings.TrimSuffix(c.URL, "/"):
			// Static hosts redirect /a/b to /a/b/ too; behave the same.
			http.Redirect(w, r, c.URL, http.StatusMovedPermanently)
			return
		}
	}
	if file, ok := s.staticFile(p); ok {
		if fi, err := os.Stat(file); err == nil && fi.IsDir() && !strings.HasSuffix(p, "/") {
			http.Redirect(w, r, p+"/", http.StatusMovedPermanently)
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		http.ServeFile(w, r, file)
		return
	}
	// Non-Markdown files (images, ...) stored alongside the pages.
	if file := filepath.Join(s.dir, filepath.FromSlash(path.Clean(p))); !strings.HasSuffix(file, ".md") {
		if fi, err := os.Stat(file); err == nil && !fi.IsDir() {
			http.ServeFile(w, r, file)
			return
		}
	}
	s.serve(w, http.StatusNotFound, notFound(p), pages)
}

func (s *site) serve(w http.ResponseWriter, status int, c content, pages []page) {
	html, err := s.renderHTML(c, pages, true)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_, _ = w.Write(html)
}

func notFound(p string) content {
	md := "# Not found\n\nThere's no page here. Pick one from the menu, or start at the [overview](/).\n"
	if p != "" {
		md = "# Not found\n\nNo page at `" + p + "`. Pick one from the menu, or start at the [overview](/).\n"
	}
	return content{Title: "Not found", URL: p, Markdown: []byte(md)}
}

// staticFile maps a URL under one of staticDirs to its file (index.html for a
// directory), if it exists.
func (s *site) staticFile(p string) (string, bool) {
	clean := path.Clean(p)
	for _, d := range staticDirs {
		if clean == "/"+d || strings.HasPrefix(clean, "/"+d+"/") {
			file := filepath.Join(s.repo, filepath.FromSlash(clean))
			fi, err := os.Stat(file)
			if err != nil {
				return "", false
			}
			if fi.IsDir() {
				if _, err := os.Stat(filepath.Join(file, "index.html")); err != nil {
					return "", false
				}
				if !strings.HasSuffix(p, "/") {
					return file, true // ServeContent redirects to the slash form
				}
				return filepath.Join(file, "index.html"), true
			}
			return file, true
		}
	}
	return "", false
}

// contents lists every page on the site.
func (s *site) contents() ([]content, []page, error) {
	pages, err := s.pages()
	if err != nil {
		return nil, nil, err
	}
	var all []content
	for _, pg := range pages {
		src, err := os.ReadFile(pg.File)
		if err != nil {
			return nil, nil, err
		}
		all = append(all, content{
			Title:    pg.Title,
			URL:      pg.URL,
			Markdown: src,
			Source:   pg.Source,
			PageDir:  path.Dir(pg.Rel),
		})
	}
	return all, pages, nil
}

// renderHTML renders one page into the layout. live adds the dev-server
// extras (live reload, build-error banner) and is false for exports.
func (s *site) renderHTML(c content, pages []page, live bool) ([]byte, error) {
	ctx := parser.NewContext()
	ctx.Set(pageDirKey, c.PageDir)
	var body bytes.Buffer
	if err := s.md.Convert(c.Markdown, &body, parser.WithContext(ctx)); err != nil {
		return nil, err
	}
	v := view{
		AssetVersion: s.assetVersion(),
		VersionLabel: s.versionLabel(),
		Live:         live,
		Title:        c.Title,
		Nav:          s.nav(pages, c.URL),
		Content:      template.HTML(body.String()),
		Source:       c.Source,
	}
	if live {
		v.Token = s.token()
		v.BuildErr = s.getBuildErr()
	}
	var out bytes.Buffer
	if err := layout.Execute(&out, v); err != nil {
		return nil, err
	}
	return out.Bytes(), nil
}

// assetVersionOverride is set for exports (e.g. to the commit SHA).
var assetVersionOverride string

// exportBuildDate is the commit date passed to exports (YYYY-MM-DD).
var exportBuildDate string

var versionRE = regexp.MustCompile(`(?m)^export const C8_MODULES_VERSION = '([^']+)';`)

// versionLabel is the release shown at the foot of the sidebar, read from
// modules/version.js: "0.1.0 alpha (build 1dfb4b8, 2026-12-01)" for an
// export, "0.1.0 alpha (dev)" on the local server.
func (s *site) versionLabel() string {
	v := "?"
	if src, err := os.ReadFile(filepath.Join(s.repo, "modules", "version.js")); err == nil {
		if m := versionRE.FindSubmatch(src); m != nil {
			v = string(m[1])
		}
	}
	if strings.HasPrefix(v, "0.") {
		v += " alpha"
	}
	if assetVersionOverride == "" {
		return v + " (dev)"
	}
	build := assetVersionOverride
	if exportBuildDate != "" {
		build += ", " + exportBuildDate
	}
	return v + " (build " + build + ")"
}

func (s *site) assetVersion() string {
	if assetVersionOverride != "" {
		return assetVersionOverride
	}
	return fmt.Sprint(s.start)
}

// pages lists the Markdown files under s.dir, in sidebar order.
func (s *site) pages() ([]page, error) {
	var pages []page
	err := filepath.WalkDir(s.dir, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() || !strings.HasSuffix(p, ".md") {
			return nil
		}
		rel, _ := filepath.Rel(s.dir, p)
		rel = filepath.ToSlash(rel)
		section := ""
		if i := strings.Index(rel, "/"); i >= 0 {
			section = rel[:i]
		}
		pages = append(pages, page{
			URL:     pageURL(rel),
			File:    p,
			Rel:     rel,
			Title:   titleOf(p, strings.TrimSuffix(rel, ".md")),
			Section: section,
			Source:  "docs/" + rel,
		})
		return nil
	})
	// The changelog lives at the repository root, next to the docs folder.
	if cl := filepath.Join(s.repo, "CHANGELOG.md"); err == nil {
		if _, statErr := os.Stat(cl); statErr == nil {
			pages = append(pages, page{URL: "/changelog/", File: cl, Rel: "changelog.md", Title: "Changelog", Source: "CHANGELOG.md"})
		}
	}
	slices.SortStableFunc(pages, func(a, b page) int {
		if c := sectionRank(a.Section) - sectionRank(b.Section); c != 0 {
			return c
		}
		if a.Section != b.Section {
			return strings.Compare(a.Section, b.Section)
		}
		// Section index pages first, then by URL.
		ai, bi := isIndex(a.Rel), isIndex(b.Rel)
		if ai != bi {
			if ai {
				return -1
			}
			return 1
		}
		return strings.Compare(a.URL, b.URL)
	})
	return pages, err
}

// isIndex reports whether a page is its folder's index. README.md counts, so
// a folder reads the same on GitHub and on the site.
func isIndex(rel string) bool {
	b := path.Base(rel)
	return b == "index.md" || b == "README.md"
}

// pageURL maps a docs-relative Markdown path to its site URL (README.md is
// an index too):
// "index.md" → "/", "guides/index.md" → "/guides/",
// "guides/adding-to-an-app.md" → "/guides/adding-to-an-app/".
func pageURL(rel string) string {
	rel = strings.TrimSuffix(rel, ".md")
	if b := path.Base(rel); b == "index" || b == "README" {
		rel = path.Dir(rel)
	}
	if rel == "." || rel == "" {
		return "/"
	}
	return "/" + rel + "/"
}

func sectionRank(section string) int {
	if section == "" {
		return -1
	}
	if i := slices.Index(sectionOrder, section); i >= 0 {
		return i
	}
	return len(sectionOrder)
}

// titleOf returns the first "# " heading of a Markdown file.
func titleOf(file, fallback string) string {
	data, err := os.ReadFile(file)
	if err == nil {
		for _, line := range strings.Split(string(data), "\n") {
			if t, ok := strings.CutPrefix(line, "# "); ok {
				return strings.TrimSpace(t)
			}
		}
	}
	return fallback
}

func (s *site) nav(pages []page, current string) []navSection {
	var out []navSection
	for _, pg := range pages {
		title := sectionTitles[pg.Section]
		if title == "" && pg.Section != "" {
			title = strings.ToUpper(pg.Section[:1]) + pg.Section[1:]
		}
		if len(out) == 0 || out[len(out)-1].Title != title {
			out = append(out, navSection{Title: title})
		}
		sec := &out[len(out)-1]
		itemTitle := pg.Title
		if pg.URL == "/" {
			itemTitle = "Overview" // the brand link above already shows the site name
		}
		sec.Items = append(sec.Items, navItem{Title: itemTitle, URL: pg.URL, Active: pg.URL == current})
	}
	return append(out, navSection{Title: "Try it", Items: []navItem{{Title: "Playground", URL: "/playground/"}}})
}

// token changes whenever the server restarts, a page file changes or the
// build status changes; open pages poll it and reload on change.
func (s *site) token() string {
	h := fnv.New64a()
	fmt.Fprint(h, s.start, s.getBuildErr())
	_ = filepath.WalkDir(s.dir, func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			if fi, err := d.Info(); err == nil {
				fmt.Fprint(h, p, fi.ModTime().UnixNano(), fi.Size())
			}
		}
		return nil
	})
	return fmt.Sprintf("%x", h.Sum64())
}

// pageDirKey carries the current page's docs-relative directory to mdLinks.
var pageDirKey = parser.NewContextKey()

// mdLinks rewrites relative links into absolute site URLs, resolved against
// the page's own location, so the same Markdown reads correctly on GitHub
// and on the site: from guides/adding-to-an-app.md, "releasing.md#steps"
// becomes "/guides/releasing/#steps" and "../index.md" becomes "/".
// Links to images and other files resolve the same way, minus the ".md" rule.
type mdLinks struct{}

func (mdLinks) Transform(doc *ast.Document, _ text.Reader, pc parser.Context) {
	dir, _ := pc.Get(pageDirKey).(string)
	if dir == "" {
		dir = "."
	}
	_ = ast.Walk(doc, func(n ast.Node, entering bool) (ast.WalkStatus, error) {
		if !entering {
			return ast.WalkContinue, nil
		}
		var dest *[]byte
		switch n := n.(type) {
		case *ast.Link:
			dest = &n.Destination
		case *ast.Image:
			dest = &n.Destination
		default:
			return ast.WalkContinue, nil
		}
		d := string(*dest)
		if d == "" || strings.Contains(d, "://") || strings.HasPrefix(d, "/") ||
			strings.HasPrefix(d, "#") || strings.HasPrefix(d, "mailto:") {
			return ast.WalkContinue, nil
		}
		target, frag, hasFrag := strings.Cut(d, "#")
		var abs string
		if strings.HasSuffix(target, ".md") {
			abs = pageURL(path.Join(dir, target))
		} else {
			abs = path.Join("/", dir, target)
		}
		if hasFrag {
			abs += "#" + frag
		}
		*dest = []byte(abs)
		return ast.WalkContinue, nil
	})
}
