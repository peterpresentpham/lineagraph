export const THEME_STORAGE_KEY = "lineagraph.theme";

// Inline this in <head> (before first paint) so the saved theme applies without a flash. It is kept
// out of ThemeToggle.tsx because that is a client module: a server component importing a string
// from one receives a reference to it, not the text.
export const themeInitScript = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
