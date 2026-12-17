/**
 * Hitori link worker.
 *
 * Two jobs, no UI:
 *
 *  1. Serve /.well-known/assetlinks.json, which is what lets Android verify this domain as an App
 *     Link for the app. Once verified, tapping a /manga link opens the app directly - the request
 *     never even reaches this worker.
 *  2. Redirect /manga?... to the kotatsu:// scheme, for everyone the verified path doesn't cover:
 *     other browsers, desktop, a sideloaded build signed with a different key.
 *
 * Anything else redirects to the repo.
 */

const APP_SCHEME = 'kotatsu://manga';
const FALLBACK_URL = 'https://github.com/Hynf5/Hitori';

/**
 * SHA-256 fingerprints of the signing certificates, read from the built APKs with
 * `apksigner verify --print-certs`. Verification fails silently if these drift from the keys the
 * app is actually signed with, so they have to be updated if the keystore ever changes.
 */
const FINGERPRINT = 'C1:16:81:34:BE:63:8D:B1:F9:5C:F9:19:A9:8B:1E:38:C4:62:CB:9B:4F:F2:EC:EB:86:F6:58:A6:CE:31:10:4F';

const ASSET_LINKS = ['io.github.hitori.kotatsu', 'io.github.hitori.kotatsu.nightly'].map((name) => ({
	relation: ['delegate_permission/common.handle_all_urls'],
	target: {
		namespace: 'android_app',
		package_name: name,
		sha256_cert_fingerprints: [FINGERPRINT],
	},
}));

function redirect(location) {
	return new Response(null, {
		status: 302,
		headers: {
			Location: location,
			'Cache-Control': 'no-store',
		},
	});
}

export default {
	fetch(request) {
		const url = new URL(request.url);

		if (url.pathname === '/.well-known/assetlinks.json') {
			return new Response(JSON.stringify(ASSET_LINKS), {
				headers: {
					// Android's verifier requires this exact content type, over https, with no redirect.
					'Content-Type': 'application/json',
					'Cache-Control': 'public, max-age=3600',
				},
			});
		}

		if (url.pathname === '/manga') {
			// Only forward links that carry enough to identify something, so a bare /manga does not
			// bounce people into an app error.
			if (url.searchParams.has('source') || url.searchParams.has('id')) {
				return redirect(APP_SCHEME + url.search);
			}
		}

		return redirect(FALLBACK_URL);
	},
};
