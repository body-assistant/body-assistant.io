// Only on the main address: open the page in the visitor's language.
// 1. a language they picked in the menu, 2. the first browser language we have, 3. English.
// Every other address, such as /de/, always stays in its own language.
(() => {
  const folders: Record<string, string> = /*FOLDERS*/ {};
  let picked: string | null = null;
  try {
    if (location.hash === "#en") localStorage.setItem("language", "en");
    picked = localStorage.getItem("language");
  } catch {}
  if (location.hash === "#en") picked = "en";
  const codes = Object.keys(folders);
  const base = (code: string) => code.toLowerCase().split("-")[0];
  const match = (wanted: string) =>
    codes.find((c) => c.toLowerCase() === wanted.toLowerCase()) || codes.find((c) => base(c) === base(wanted));
  let code = codes.find((c) => c === picked);
  for (const wanted of navigator.languages || [navigator.language]) code = code || match(wanted);
  if (code && folders[code]) {
    const file = location.protocol === "file:" ? "index.html" : "";
    location.replace(folders[code] + file + location.search + location.hash);
  }
})();
