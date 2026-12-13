import fs from "node:fs"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { viteSingleFile } from "vite-plugin-singlefile"

const pkg = JSON.parse(
	fs.readFileSync(new URL("./package.json", import.meta.url), "utf-8"),
) as { version: string }

export default defineConfig({
	base: './',
	define: {
		__APP_VERSION__: JSON.stringify(pkg.version),
	},
	plugins: [
		react(),
		viteSingleFile(),
		{
			name: 'html-transform',
			transformIndexHtml(html: string) {
				const timestamp = new Date().toLocaleString();
				const metaTags = `
    <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
    <meta http-equiv="Pragma" content="no-cache" />
    <meta http-equiv="Expires" content="0" />`;

				return html
					.replace('</head>', `${metaTags}\n  </head>`)
					.replace(
						/<title>Attendant Scheduler[^<]*<\/title>/,
						`<title>Attendant Scheduler v${pkg.version} (Build: ${timestamp})</title>`,
					);
			},
		},
	],
	test: {
		globals: true,
		environment: 'node',
	},
})
