// Galaxy Device Issue Triage Console - frontend

const FILTERS = [
  "All", "P0", "P1", "P2", "Camera", "Battery", "Connectivity",
  "Foldable UX", "UI", "Performance",
];

let triagedIssues = [];
let activeFilter = "All";

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = String(value);
}

function showError(message) {
  const panel = document.getElementById("error-panel");
  if (!panel) return;
  panel.textContent = message;
  panel.hidden = false;
}

function clearError() {
  const panel = document.getElementById("error-panel");
  if (!panel) return;
  panel.textContent = "";
  panel.hidden = true;
}

async function requestTriage(issue) {
  const response = await fetch("/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(issue),
  });
  if (!response.ok) throw new Error(`triage request failed: ${response.status}`);
  return response.json();
}

function createBadge(text, className) {
  const badge = document.createElement("span");
  badge.className = `badge ${className || ""}`.trim();
  badge.textContent = text;
  return badge;
}

function createCard(item) {
  const issue = item.issue;
  const result = item.result;
  const card = document.createElement("article");
  card.className = `card card-${String(result.priority || "P2").toLowerCase()}`;
  if (result.priority === "P0") card.classList.add("card-p0");

  const top = document.createElement("div");
  top.className = "card-topline";
  top.append(createBadge(result.priority || "P2", `priority-${String(result.priority || "P2").toLowerCase()}`));
  const id = document.createElement("span");
  id.className = "issue-id";
  id.textContent = issue.id || "unknown-id";
  top.append(id);

  const title = document.createElement("h3");
  title.textContent = issue.title || "Untitled issue";
  const details = document.createElement("p");
  details.className = "issue-details";
  details.textContent = `${issue.device || "Unknown device"}  /  ${issue.area || "Unknown area"}`;

  const metrics = document.createElement("div");
  metrics.className = "metrics";
  [["Severity", issue.severity], ["Repro rate", `${issue.reproRate}%`], ["Impact", issue.impactScope]].forEach(([label, value]) => {
    const metric = document.createElement("div");
    metric.className = "metric";
    const metricLabel = document.createElement("span");
    metricLabel.textContent = label;
    const metricValue = document.createElement("strong");
    metricValue.textContent = value || "-";
    metric.append(metricLabel, metricValue);
    metrics.append(metric);
  });

  const footer = document.createElement("div");
  footer.className = "card-footer";
  const owner = document.createElement("span");
  owner.className = "owner";
  owner.textContent = `Owner: ${result.owner || "Unassigned"}`;
  footer.append(owner);
  if (result.ownerReview) footer.append(createBadge("Review required", "review-badge"));

  const tests = document.createElement("p");
  tests.className = "tests";
  tests.textContent = `Required tests: ${(result.requiredTests || []).join(" · ") || "None"}`;

  card.append(top, title, details, metrics, tests, footer);
  return card;
}

function renderSummary() {
  const counts = { P0: 0, P1: 0, P2: 0, review: 0 };
  triagedIssues.forEach(({ result }) => {
    counts[result.priority] = (counts[result.priority] || 0) + 1;
    if (result.ownerReview) counts.review += 1;
  });
  setText("summary-p0", counts.P0);
  setText("summary-p1", counts.P1);
  setText("summary-p2", counts.P2);
  setText("summary-review", counts.review);
}

function matchesFilter(item) {
  return activeFilter === "All" || activeFilter === item.result.priority || activeFilter === item.issue.area;
}

function renderBoard() {
  const board = document.getElementById("issue-board");
  if (!board) return;
  board.replaceChildren();
  const visibleIssues = triagedIssues.filter(matchesFilter);
  if (!visibleIssues.length) {
    const empty = document.createElement("p");
    empty.className = "placeholder";
    empty.textContent = "No issues match this filter.";
    board.append(empty);
    return;
  }
  visibleIssues.forEach((item) => board.append(createCard(item)));
}

function renderFilters() {
  const bar = document.getElementById("filter-bar");
  if (!bar) return;
  bar.replaceChildren();
  FILTERS.forEach((filter) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter-button";
    button.textContent = filter;
    button.setAttribute("aria-pressed", String(activeFilter === filter));
    if (activeFilter === filter) button.classList.add("is-active");
    button.addEventListener("click", () => {
      activeFilter = filter;
      renderFilters();
      renderBoard();
    });
    bar.append(button);
  });
}

async function loadIssues() {
  clearError();
  const response = await fetch("/api/issues");
  if (!response.ok) throw new Error(`issue request failed: ${response.status}`);
  const issues = await response.json();
  if (!Array.isArray(issues)) throw new Error("issue response was not an array");
  triagedIssues = await Promise.all(issues.map(async (issue) => ({ issue, result: await requestTriage(issue) })));
  renderSummary();
  renderFilters();
  renderBoard();
}

loadIssues().catch((error) => {
  console.error(error);
  showError("Unable to load the issue queue. Check that the triage server is running and try again.");
});
