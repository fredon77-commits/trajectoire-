// Dessine avec Chromium les PDF décrits par pdf.mjs. Usage : node binaires.cjs plan.json dossier
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
(async () => {
  const plan = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), nav = await chromium.launch(), page = await nav.newPage();
  const x = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  for (const [chemin, p] of Object.entries(plan)) {
    if (p.moteur !== "chromium") continue;
    const cible = path.join(process.argv[3], chemin); fs.mkdirSync(path.dirname(cible), { recursive: true });
    await page.setContent(`<meta charset=utf-8><style>@page{size:595pt 842pt;margin:0}body{margin:0;font-family:"Liberation Sans",Arial}section{position:relative;width:595pt;height:841pt;page-break-after:always;overflow:hidden}span{position:absolute;white-space:pre}</style>` + p.pages.map((l) => `<section>${l.map(([a, y, t, al, s, g]) => `<span style="top:${y - t}pt;${al === "d" ? `right:${595 - a}pt` : `left:${a}pt`};font-size:${t}pt${g ? ";font-weight:700" : ""}">${x(s)}</span>`).join("")}</section>`).join(""));
    fs.writeFileSync(cible, await page.pdf({ preferCSSPageSize: true }));
  }
  await nav.close();
})();
