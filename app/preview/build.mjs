// Builds the browser preview bundle (site/index.html is generated from it by site/build-site.mjs).
//
// The web dependencies are not part of the app's own package.json: react-native-web and esbuild
// only exist for this preview. Point WEB_DEPS at a folder that has react, react-dom,
// react-native-web and esbuild installed; it defaults to a sibling .web-deps folder.
//
//   WEB_DEPS=/path/to/deps node preview/build.mjs
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, '..');
const deps = process.env.WEB_DEPS || path.join(appRoot, '.web-deps');
const dep = (name) => path.join(deps, name);
const shim = (name) => path.join(here, 'shims', name);

const esbuild = await import(pathToFileURL(path.join(deps, 'esbuild/lib/main.js')).href);

await esbuild.build({
  entryPoints: [path.join(here, 'main.tsx')],
  bundle: true,
  outfile: path.join(here, 'dist/bundle.js'),
  jsx: 'automatic',
  loader: { '.tsx': 'tsx', '.ts': 'ts', '.ttf': 'empty' },
  define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"' },
  alias: {
    'react-native': dep('react-native-web'),
    'react': dep('react'),
    'react-dom': dep('react-dom'),
    'react-native-svg': shim('react-native-svg.tsx'),
    'expo-font': shim('expo-font.ts'),
    'expo-print': shim('expo-print.ts'),
    'expo-sharing': shim('expo-sharing.ts'),
    '@notifee/react-native': shim('notifee.ts'),
    '@react-native-async-storage/async-storage': shim('async-storage.ts'),
  },
  logLevel: 'info',
});
