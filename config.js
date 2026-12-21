// Settings you can change without touching the code. Edit on GitHub (pencil icon) and commit.
window.FRT_CONFIG = {
  // The partner site shown in the second big tab at the top.
  partner: {
    name: 'Outbreak watch tool',
    url: 'https://outbreak-watch.github.io/',
    embed: true       // true = show their site inside this page; false = just a link
  },
  // Live outbreak feed from the partner (JSON, or their HTML page with a SNAPSHOT block). Adds to alerts.csv / hcid_risk.csv: outbreaks appear in the report
  // (and HCID outbreaks also on the HCID map layer). Leave '' to use the local files only.
  outbreakFeed: 'https://outbreak-watch.github.io/index.html',   // Outbreak Watch page: the SNAPSHOT block is parsed out of the HTML. A plain JSON feed URL works too (see API.md).
  feedTimeoutMs: 6000,
  // Where 'Report a problem' links go (a new GitHub issue on your repo)
  issuesUrl: 'https://github.com/g4d3/frt/issues/new'
  // mapFeed: function (json, db) { return { alerts: [...], hcid: [...] }; }   // only if their JSON needs custom translation
};
