package main

import (
	"io/fs"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/yuin/goldmark/parser"
)

func newTestSite(t *testing.T) *site {
	t.Helper()
	return newSite("../../docs")
}

func get(s *site, target string) *httptest.ResponseRecorder {
	rec := httptest.NewRecorder()
	s.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, target, nil))
	return rec
}

var (
	linkRE = regexp.MustCompile(`(?:href|src)="([^"]+)"`)
	idRE   = regexp.MustCompile(`id="([^"]+)"`)
)

// TestLiveServerServesEverything checks every page
// renders on the dev server, with live reload switched on.
func TestLiveServerServesEverything(t *testing.T) {
	s := newTestSite(t)
	all, _, err := s.contents()
	if err != nil {
		t.Fatal(err)
	}
	if len(all) < 6 {
		t.Fatalf("only %d pages found", len(all))
	}
	for _, c := range all {
		rec := get(s, c.URL)
		if rec.Code != http.StatusOK {
			t.Errorf("GET %s: status %d", c.URL, rec.Code)
		} else if !strings.Contains(rec.Body.String(), `fetch("/_reload"`) {
			t.Errorf("GET %s: live reload missing on the dev server", c.URL)
		}
	}
	// Without the trailing slash, redirect like a static host would.
	if rec := get(s, "/guides/adding-to-an-app"); rec.Code != http.StatusMovedPermanently || rec.Header().Get("Location") != "/guides/adding-to-an-app/" {
		t.Errorf("GET /guides/adding-to-an-app: %d -> %q, want 301", rec.Code, rec.Header().Get("Location"))
	}
}

// TestExportLinks exports the site and checks it the way a static host
// serves it: every internal href/src on every page must be an existing
// file (no redirects), and every #anchor must exist on its target page.
func TestExportLinks(t *testing.T) {
	s := newTestSite(t)
	out := t.TempDir()
	n, err := s.export(out, "docs.example.com")
	if err != nil {
		t.Fatal(err)
	}

	files := map[string]string{} // site URL path of each HTML file -> contents
	err = filepath.WalkDir(out, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || !strings.HasSuffix(p, ".html") {
			return err
		}
		data, err := os.ReadFile(p)
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(out, p)
		files["/"+filepath.ToSlash(rel)] = string(data)
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != n+4 { // + 404.html + playground/index.html, shell.html and breakdown.html
		t.Errorf("exported %d HTML files, want %d pages + 404.html + the three playground pages", len(files), n)
	}

	checked := 0
	for file, body := range files {
		if strings.Contains(body, `fetch("/_reload"`) {
			t.Errorf("%s: exported page still has dev-server live reload", file)
		}
		base, _ := url.Parse(strings.TrimSuffix(file, "index.html"))
		for _, m := range linkRE.FindAllStringSubmatch(body, -1) {
			ref, err := url.Parse(m[1])
			if err != nil {
				t.Errorf("%s: bad link %q: %v", file, m[1], err)
				continue
			}
			if ref.Scheme != "" || ref.Host != "" {
				continue // external
			}
			target := base.ResolveReference(ref)
			p := target.Path
			if strings.HasSuffix(p, "/") {
				p += "index.html"
			}
			checked++
			if _, err := os.Stat(filepath.Join(out, filepath.FromSlash(p))); err != nil {
				t.Errorf("%s: link %q -> %s is not a file in the export", file, m[1], p)
				continue
			}
			if frag := target.Fragment; frag != "" && !hasID(files[p], frag) {
				t.Errorf("%s: link %q -> anchor #%s not found in %s", file, m[1], frag, p)
			}
		}
	}
	if checked < 40 {
		t.Errorf("only %d links checked; is the link pattern still right?", checked)
	}

	for _, f := range []string{"index.html", "404.html", ".nojekyll", "CNAME", "_assets/site.css",
		"_assets/inter-LICENSE.txt", "guides/adding-to-an-app/index.html", "changelog/index.html",
		"playground/index.html", "playground/playground.js", "modules/web-core/prefs.js", "modules/config.js"} {
		if _, err := os.Stat(filepath.Join(out, f)); err != nil {
			t.Errorf("export is missing %s", f)
		}
	}
	if cname, _ := os.ReadFile(filepath.Join(out, "CNAME")); string(cname) != "docs.example.com\n" {
		t.Errorf("CNAME = %q", cname)
	}
	if _, err := s.export(out, ""); err == nil {
		t.Error("exporting into a non-empty directory should fail")
	}
}

func hasID(body, id string) bool {
	for _, m := range idRE.FindAllStringSubmatch(body, -1) {
		if m[1] == id {
			return true
		}
	}
	return false
}

// TestPlayground checks the playground and the modules it imports are
// served, so it runs on the site as it does from a checkout.
func TestPlayground(t *testing.T) {
	s := newTestSite(t)
	for _, tc := range []struct {
		path        string
		status      int
		contentType string
	}{
		{"/playground/", 200, "text/html"},
		{"/playground/playground.js", 200, "text/javascript"},
		{"/modules/web-core/prefs.js", 200, "text/javascript"},
		{"/modules/config.js", 200, "text/javascript"},
		{"/modules/theme/tokens.css", 200, "text/css"},
		{"/modules/theme/inter-latin.woff2", 200, "font/woff2"},
		{"/modules/nope.js", 404, ""},
		{"/modules/../go.mod", 404, ""},
	} {
		rec := get(s, tc.path)
		if rec.Code != tc.status {
			t.Errorf("GET %s: status %d, want %d", tc.path, rec.Code, tc.status)
		} else if tc.contentType != "" && !strings.HasPrefix(rec.Header().Get("Content-Type"), tc.contentType) {
			t.Errorf("GET %s: type %q", tc.path, rec.Header().Get("Content-Type"))
		}
	}
	if rec := get(s, "/playground"); rec.Code != http.StatusMovedPermanently || rec.Header().Get("Location") != "/playground/" {
		t.Errorf("GET /playground: %d -> %q, want 301 -> /playground/", rec.Code, rec.Header().Get("Location"))
	}
}

func TestVersionLabel(t *testing.T) {
	s := newTestSite(t)
	if got := s.versionLabel(); !regexp.MustCompile(`^\d+\.\d+\.\d+( alpha)? \(dev\)$`).MatchString(got) {
		t.Errorf("versionLabel() = %q", got)
	}
	assetVersionOverride, exportBuildDate = "abc123", "2026-12-01"
	defer func() { assetVersionOverride, exportBuildDate = "", "" }()
	if got := s.versionLabel(); !strings.HasSuffix(got, " (build abc123, 2026-12-01)") {
		t.Errorf("versionLabel() for an export = %q", got)
	}
}

func TestMarkdownLinkRewrite(t *testing.T) {
	s := newTestSite(t)
	render := func(pageDir, src string) string {
		ctx := parser.NewContext()
		ctx.Set(pageDirKey, pageDir)
		var out strings.Builder
		if err := s.md.Convert([]byte(src), &out, parser.WithContext(ctx)); err != nil {
			t.Fatal(err)
		}
		return out.String()
	}
	for _, tc := range []struct{ dir, src, want string }{
		{"guides", "[x](releasing.md#steps)", `href="/guides/releasing/#steps"`},
		{"guides", "[x](../reference/web-core.md)", `href="/reference/web-core/"`},
		{"guides", "[x](../decisions/README.md)", `href="/decisions/"`},
		{"guides", "[x](../index.md#modules)", `href="/#modules"`},
		{"guides", "[x](index.md)", `href="/guides/"`},
		{".", "[x](guides/adding-to-an-app.md)", `href="/guides/adding-to-an-app/"`},
		{".", "![d](img/diagram.png)", `src="/img/diagram.png"`},
		{"guides", "[x](https://e.com/x.md)", `href="https://e.com/x.md"`},
		{"guides", "[x](/playground/)", `href="/playground/"`},
		{"guides", "[x](#local)", `href="#local"`},
	} {
		if got := render(tc.dir, tc.src); !strings.Contains(got, tc.want) {
			t.Errorf("in %s/, %s rendered %q, want %s", tc.dir, tc.src, got, tc.want)
		}
	}
}

func TestNotFound(t *testing.T) {
	s := newTestSite(t)
	for _, u := range []string{"/nope/", "/guides/nope/", "/../go.mod", "/tests/util.test.mjs"} {
		if rec := get(s, u); rec.Code != http.StatusNotFound {
			t.Errorf("GET %s: status %d, want 404", u, rec.Code)
		}
	}
}

func TestGoFingerprintWatchesSources(t *testing.T) {
	root := t.TempDir()
	write := func(rel, content string) {
		p := filepath.Join(root, filepath.FromSlash(rel))
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	write("go.mod", "module x\n")
	write("tools/docs/site.go", "package main\n")
	write("tools/docs/layout.html", "<p>")
	write("docs/index.md", "# x\n")

	base := goFingerprint(root)
	for _, tc := range []struct {
		rel     string
		changes bool
	}{
		{"tools/docs/site.go", true},     // nested "docs" dir is source, not content
		{"tools/docs/layout.html", true}, // embedded template
		{"tools/docs/assets/site.css", true},
		{"tools/docs/new.go", true}, // new file
		{"docs/index.md", false},    // content is read live, no rebuild
		{"docs/extra.go", false},
		{"playground/index.html", false},  // served live
		{"modules/web-core/x.css", false}, // served live
	} {
		write(tc.rel, "changed "+tc.rel)
		got := goFingerprint(root)
		if (got != base) != tc.changes {
			t.Errorf("writing %s: fingerprint changed=%v, want %v", tc.rel, got != base, tc.changes)
		}
		base = got
	}
}

func TestAssets(t *testing.T) {
	s := newTestSite(t)
	for _, tc := range []struct{ path, contentType string }{
		{"/_assets/site.css", "text/css"},
		{"/_assets/badge.svg", "image/svg+xml"},
		{"/_assets/inter-latin.woff2", "font/woff2"},
		{"/_assets/inter-LICENSE.txt", "text/plain"},
	} {
		rec := get(s, tc.path)
		if rec.Code != http.StatusOK || !strings.HasPrefix(rec.Header().Get("Content-Type"), tc.contentType) {
			t.Errorf("GET %s: status %d, type %q", tc.path, rec.Code, rec.Header().Get("Content-Type"))
		}
	}
}
