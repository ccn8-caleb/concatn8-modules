# drive

Google Drive sync without a server: sign-in, the app's files in Drive, and the
decision of which side wins. Shared by Kanji Nexus and Katachi. Source:
`modules/drive/`. An app copies it into `site/js/c8/drive/`
([Adding the modules to an app](../guides/adding-to-an-app.md)).

The files live in Drive's hidden app folder (scope `drive.appdata`): only this app can
see them, and nothing else in the person's Drive is reachable. What the app stores,
how it merges two copies and what it shows stay in the app: Kanji Nexus keeps one file
per map and asks on conflicts, Katachi keeps one snapshot and merges answer by answer.

## Settings

```js
// site/js/c8/config.js
export default {
  storagePrefix: 'kanji_nexus',  // the token is kept as kanji_nexus_gdrive_token
  // …other modules' fields
  drive: { clientId: '1055…apps.googleusercontent.com' },  // '' for no Drive sync
};
```

The client ID is an OAuth 2.0 "Web application" client from Google Cloud Console
(APIs & Services, then Credentials), with the Drive API enabled and the
`drive.appdata` scope on its consent screen. It's public by design. Its "Authorized
JavaScript origins" must list every origin the app is served from, including
`http://localhost:<port>` for local testing. `auth.js` fails on load without
`drive.clientId` (a string) and `storagePrefix`.

## auth.js

Google Identity Services' token model: a token lasts about an hour and can't be
renewed without a click, so only button handlers ask for one, and automatic syncs use
`cachedToken()` and report "sign-in expired" when it's gone.

| Export | What it does |
| --- | --- |
| `driveConfigured` | `true` when the app has a client ID. Show no Drive sync when it's `false` |
| `isSecureOrigin()` | Google signs in only on HTTPS pages and localhost. Offer an explanation instead of the button elsewhere |
| `loadGis()` | Loads Google's sign-in script once. Call it early when sync is on, so the popup opens without delay |
| `requestToken(clientId?)` | Opens Google's popup (consent the first time) and resolves to an access token, cached in localStorage for every tab. Call only from a click. Rejects with `AuthError` |
| `cachedToken()` | The cached token, or `null` within a minute of expiry |
| `clearToken()` | Forgets the cached token (after a `TokenExpiredError`) |
| `revoke()` | Signs out: forgets the token and revokes it at Google |
| `AuthError` | `code` is Google's reason: `popup_closed`, `popup_failed_to_open`, `access_denied`, `scope_denied` (the Drive box was unticked), `superseded` (a newer request replaced it) |
| `SCOPE` | `https://www.googleapis.com/auth/drive.appdata` |

## files.js

Drive's REST API (v3) for JSON files in the app folder. Every call takes the token
first.

| Export | What it does |
| --- | --- |
| `findFile(token, name)` | The newest file with this name (two devices connecting at once can create two), as `{ id, version, modifiedTime }`, or `null` |
| `getMeta(token, id)` | `{ id, version, modifiedTime }`, or `null` if it's gone. `version` goes up on every change, so comparing it avoids a download |
| `download(token, id)` | The file's text |
| `create(token, text, name)` | A new file in the app folder; returns its metadata |
| `update(token, id, text)` | Replaces the file's content; returns the new metadata |
| `remove(token, id)` | Deletes it for good (app-folder files can't be trashed) |
| `TokenExpiredError` | Thrown on 401: clear the token and wait for a click. Other failures throw `Error("Google Drive <status>: <Google's message>")` |

## sync.js

For apps that keep a whole snapshot and want to ask before overwriting either side.
Hash the app's canonical text, and store the hash both sides agreed on at each sync.

| Export | What it does |
| --- | --- |
| `decide({ localHash, remoteHash, baseHash })` | `'push'` (Drive has nothing, or only this device changed), `'pull'` (only Drive changed), `'adopt'` (already the same), `'first'` (first sync here and they differ: ask), `'conflict'` (both changed: ask) |
| `sha256(text)` | Hex SHA-256 of the text |

The playground runs `decide` on three texts. Sign-in itself needs a client ID that
lists the page's origin, so it's checked in the apps.
