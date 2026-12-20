import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
export default { preprocess: vitePreprocess(), compilerOptions: { warningFilter: (a) => !/deprecated/.test(a.code) } };
