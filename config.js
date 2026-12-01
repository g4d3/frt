// Settings you can change without touching the code. Edit on GitHub (pencil icon) and commit.
window.FRT_CONFIG = {
  // The partner site shown in the second big tab at the top.
  partner: {
    name: 'Outbreak watch tool',
    url: '',          // e.g. 'https://their-site.example/'  (leave '' until you have it)
    embed: true       // true = show their site inside this page; false = just a link
  },
  // Live outbreak feed (JSON) from the partner's API. Adds to alerts.csv / hcid_risk.csv: outbreaks appear in the report
  // (and HCID outbreaks also on the HCID map layer). Leave '' to use the local files only.
  outbreakFeed: '',
  feedTimeoutMs: 6000
  // mapFeed: function (json, db) { return { alerts: [...], hcid: [...] }; }   // only if their JSON needs custom translation
};
