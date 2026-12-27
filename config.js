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
  // Security: the HTML option executes the partner's marked JavaScript block with new Function.
  // Use a validated JSON feed instead when one is available. See API.md and SECURITY.md.
  outbreakFeed: 'https://outbreak-watch.github.io/index.html',
  // The partner labelled its 21 Dec 2026 snapshot "Draft for colleague feedback, not verified or approved for use".
  // Keep this status until the partner owner explicitly approves the feed for FRT.
  outbreakFeedStatus: 'draft-unverified',
  outbreakFeedWarning: 'DRAFT / UNVERIFIED PARTNER DATA: Outbreak Watch labelled its snapshot as draft for colleague feedback, not verified or approved for use. Confirm every partner alert and HCID row against current UKHSA, NaTHNaC or the original source before relying on it.',
  feedTimeoutMs: 6000,
  // Where 'Report a problem' links go (a new GitHub issue on your repo)
  issuesUrl: 'https://github.com/g4d3/frt/issues/new'
  // mapFeed: function (json, db) { return { alerts: [...], hcid: [...] }; }   // only if their JSON needs custom translation
};
