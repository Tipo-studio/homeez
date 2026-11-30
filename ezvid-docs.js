const $ = id => document.getElementById(id);
const apiOrigin = "https://api.ezvid.net";
const state = { groups: new Map(), operations: new Map(), active: null, language: "shell", schemes: {}, credentials: new Map() };
const clients = {
  shell: [["curl", "Shell cURL"], ["wget", "Shell Wget"]],
  ruby: [["ruby", "Ruby Net::HTTP"]],
  node: [["node", "Node.js Fetch"]],
  php: [["php", "PHP cURL"]],
  python: [["python", "Python Requests"]],
  javascript: [["javascript", "JavaScript Fetch"]],
  go: [["go", "Go net/http"]],
};

function node(tag, text = "", className = "") {
  const result = document.createElement(tag);
  result.textContent = text;
  if (className) result.className = className;
  return result;
}

function icon(file) {
  const image = node("img");
  image.src = "assets/ezvid/" + file;
  image.alt = "";
  return image;
}

function methodBadge(operation) {
  return node("span", operation.method.toUpperCase(), "reference-method");
}

function routeRow(operation) {
  const row = node("div", "", "reference-path");
  row.append(methodBadge(operation), node("code", operation.path));
  return row;
}

function operationLink(operation, usePath) {
  const link = node("a");
  link.href = "#operation/" + encodeURIComponent(operation.id);
  link.dataset.operation = operation.id;
  const description = node(usePath ? "code" : "span", usePath ? operation.path : operation.name);
  link.append(...(usePath ? [methodBadge(operation), description] : [description, methodBadge(operation)]));
  return link;
}

function renderNav() {
  const terms = $("reference-search").value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const groups = [];
  for (const [name, operations] of state.groups) {
    const visible = operations.filter(operation => terms.every(term => operation.searchable.includes(term)));
    if (!visible.length) continue;
    const details = node("details");
    details.open = Boolean(terms.length || state.active?.group === name);
    const summary = node("summary");
    summary.append(node("span", name), icon("328ad.svg"));
    details.append(summary, ...visible.map(operation => operationLink(operation, false)));
    groups.push(details);
  }
  $("reference-groups").replaceChildren(...(groups.length ? groups : [node("p", "No endpoints match your search.")]));
}

function schemeHeader(name) {
  const scheme = state.schemes[name];
  if (!scheme) return "";
  return scheme.type === "http" ? "Authorization" : scheme.name;
}

function selectScheme() {
  const name = $("auth-scheme").value;
  $("auth-name").textContent = schemeHeader(name);
  $("auth-value").value = state.credentials.get(name) || "";
  $("auth-value").placeholder = state.schemes[name]?.type === "http" ? "YOUR_TOKEN" : "YOUR_API_KEY";
}

function renderExample() {
  const operation = state.active;
  if (!operation) return;
  const [client, label] = [
    $("reference-client").value,
    $("reference-client").selectedOptions[0].textContent,
  ];
  const url = new URL(operation.path, apiOrigin);
  for (const parameter of operation.parameters) {
    if (parameter.in === "query" && parameter.required) url.searchParams.set(parameter.name, parameter.schema?.default ?? "YOUR_VALUE");
  }
  const endpoint = decodeURI(url.href);
  const firstScheme = operation.auth[0];
  const header = schemeHeader(firstScheme);
  const credential = state.schemes[firstScheme]?.type === "http" ? "Bearer YOUR_TOKEN" : "YOUR_API_KEY";
  const quotedURL = JSON.stringify(endpoint);
  const headerPair = header ? JSON.stringify(header) + ": " + JSON.stringify(credential) : "";
  const headers = header ? "{" + headerPair + "}" : "{}";
  const samples = {
    curl: "curl '" + endpoint + "'" + (header ? " \\" + "\n  --header '" + header + ": " + credential + "'" : ""),
    wget: "wget -qO- " + (header ? "--header='" + header + ": " + credential + "' " : "") + "'" + endpoint + "'",
    ruby: "require 'net/http'\n\nuri = URI(" + quotedURL + ")\nrequest = Net::HTTP::Get.new(uri)\n" + (header ? "request[" + JSON.stringify(header) + "] = " + JSON.stringify(credential) + "\n" : "") + "puts Net::HTTP.start(uri.hostname, uri.port, use_ssl: true) { |http| http.request(request).body }",
    node: "const response = await fetch(" + quotedURL + ", {\n  headers: " + headers + ",\n});\nconsole.log(await response.json());",
    javascript: "const response = await fetch(" + quotedURL + ", {\n  headers: " + headers + ",\n});\nconsole.log(await response.json());",
    php: "<?php\n$ch = curl_init(" + quotedURL + ");\n" + (header ? "curl_setopt($ch, CURLOPT_HTTPHEADER, [" + JSON.stringify(header + ": " + credential) + "]);\n" : "") + "curl_exec($ch);\ncurl_close($ch);",
    python: "import requests\n\nresponse = requests.get(" + quotedURL + ", headers=" + headers + ")\nprint(response.json())",
    go: "req, err := http.NewRequest(\"GET\", " + quotedURL + ", nil)\nif err != nil { return err }\n" + (header ? "req.Header.Set(" + JSON.stringify(header) + ", " + JSON.stringify(credential) + ")\n" : "") + "resp, err := http.DefaultClient.Do(req)",
  };
  $("request-client-label").textContent = label;
  $("request-code").textContent = samples[client];
}

function selectLanguage(language) {
  state.language = language;
  for (const button of document.querySelectorAll("[data-language]")) button.setAttribute("aria-pressed", String(button.dataset.language === language));
  const more = $("reference-more");
  const extraLanguage = language === "javascript" || language === "go";
  more.value = extraLanguage ? language : "";
  more.classList.toggle("is-selected", extraLanguage);
  $("reference-client").replaceChildren(...clients[language].map(([value, name]) => new Option(name, value)));
  renderExample();
}

function detailList(items) {
  const list = node("dl", "", "reference-detail-list");
  for (const [label, meta, description] of items) {
    const item = node("div");
    const title = node("dt");
    title.append(node("code", label));
    if (meta) title.append(node("span", meta));
    item.append(title);
    if (description) item.append(node("dd", description));
    list.append(item);
  }
  return list;
}

function renderOperation(operation, scroll = false) {
  state.active = operation;
  $("reference-group-title").textContent = operation.group;
  const group = state.groups.get(operation.group);
  $("operations-count").textContent = group.length + (group.length === 1 ? " endpoint" : " endpoints");
  $("reference-operations").replaceChildren(...group.map(entry => {
    const item = node("li");
    item.append(operationLink(entry, true));
    return item;
  }));
  $("reference-operation-title").textContent = operation.name;
  $("reference-required").hidden = !operation.auth.length;
  const details = $("operation-details");
  details.replaceChildren(routeRow(operation));
  if (operation.description) details.append(node("p", operation.description));
  if (operation.parameters.length) {
    details.append(node("h3", "Parameters"), detailList(operation.parameters.map(parameter => [
      parameter.name,
      [parameter.in, parameter.schema?.type, parameter.required ? "required" : "optional"].filter(Boolean).join(" · "),
      [parameter.description, parameter.schema?.enum?.length ? "Allowed values: " + parameter.schema.enum.join(", ") : ""].filter(Boolean).join(" "),
    ])));
  }
  details.append(node("h3", "Responses"), detailList(Object.entries(operation.responses).map(([code, response]) => [code, response.description || "", ""])));
  $("request-route").replaceChildren(routeRow(operation));
  document.querySelector(".reference-group").hidden = false;
  $("reference-operation").hidden = false;
  document.querySelector(".open-client").disabled = false;
  renderNav();
  const inIntro = !location.hash.startsWith("#operation/");
  const introduction = document.querySelector(".reference-intro-link");
  if (inIntro) introduction.setAttribute("aria-current", "location");
  else introduction.removeAttribute("aria-current");
  for (const link of document.querySelectorAll("[data-operation]")) {
    if (link.dataset.operation === operation.id && (!inIntro || link.closest("#reference-operations"))) link.setAttribute("aria-current", "location");
  }
  renderExample();
  if (scroll) $("reference-operation").scrollIntoView({ block: "start" });
}

async function readSpec(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("OpenAPI request failed");
  const spec = await response.json();
  if (!spec.info || !Object.keys(spec.paths || {}).length) throw new Error("Invalid OpenAPI document");
  return spec;
}

function openHash() {
  const match = location.hash.match(/^#operation\/(.+)$/);
  if (match) {
    try {
      const operation = state.operations.get(decodeURIComponent(match[1]));
      if (operation) renderOperation(operation, true);
    } catch {
      return;
    }
  } else if (state.active) renderOperation(state.active);
}

async function loadReference() {
  try {
    const spec = await readSpec(apiOrigin + "/openapi.json", { signal: AbortSignal.timeout(3500) })
      .catch(() => readSpec("assets/ezvid/openapi.json"));
    state.schemes = spec.components?.securitySchemes || {};
    const authChoices = Object.keys(state.schemes);
    $("auth-scheme").replaceChildren(...authChoices.map(name => new Option(name, name)));
    selectScheme();
    $("reference-title").textContent = spec.info.title;
    $("api-version").textContent = spec.info.version;
    $("openapi-version").textContent = "OpenAPI " + spec.openapi;

    for (const [path, item] of Object.entries(spec.paths)) {
      if (!item.get) continue;
      const data = item.get;
      const group = data.tags?.[0] || "Other";
      const operation = {
        id: data.operationId || path,
        name: data.summary || path,
        path,
        group,
        method: "get",
        description: data.description,
        parameters: [...(item.parameters || []), ...(data.parameters || [])],
        responses: data.responses || {},
        auth: [...new Set((data.security || spec.security || []).flatMap(Object.keys))],
      };
      operation.searchable = [operation.name, operation.path, group, operation.method].join(" ").toLowerCase();
      if (!state.groups.has(group)) state.groups.set(group, []);
      state.groups.get(group).push(operation);
      state.operations.set(operation.id, operation);
    }

    const initial = state.groups.get("DramaWave API")?.[0] || state.operations.values().next().value;
    if (!initial) throw new Error("No documented GET operations");
    $("reference-status").hidden = true;
    renderOperation(initial);
    openHash();
  } catch {
    $("reference-status").textContent = "Unable to load the API reference. Use the OpenAPI download to view the published specification.";
  }
}

async function copyText(text, button) {
  const label = button.lastChild;
  const original = label.textContent;
  try {
    await navigator.clipboard.writeText(text);
    label.textContent = "Copied";
  } catch {
    label.textContent = "Copy unavailable";
  }
  setTimeout(() => { label.textContent = original; }, 1600);
}

function openClient() {
  const operation = state.active;
  if (!operation) return;
  const dialog = document.querySelector(".reference-dialog");
  $("test-route").replaceChildren(routeRow(operation));
  const fields = operation.parameters.filter(entry => ["path", "query"].includes(entry.in)).map(parameter => {
    const label = node("label", parameter.name + (parameter.required ? " (required)" : ""));
    const input = node("input");
    input.name = parameter.name;
    input.dataset.location = parameter.in;
    input.required = Boolean(parameter.required);
    if (parameter.schema?.default !== undefined) input.placeholder = String(parameter.schema.default);
    label.append(input);
    return label;
  });
  $("test-fields").replaceChildren(...fields);
  $("test-status").textContent = operation.auth.length ? "Uses the key entered in Authentication. Requests may use your quota." : "";
  $("test-response").hidden = true;
  dialog.showModal();
}

async function sendRequest(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const operation = state.active;
  const status = $("test-status");
  const output = $("test-response");
  const headers = {};
  if (operation.auth.length) {
    const selected = $("auth-scheme").value;
    if (!operation.auth.includes(selected) || !state.credentials.get(selected)) {
      status.textContent = "Enter a credential for " + operation.auth.join(" or ") + " in Authentication.";
      return;
    }
    const value = state.credentials.get(selected);
    headers[schemeHeader(selected)] = state.schemes[selected].type === "http" ? "Bearer " + value : value;
  }

  const inputs = [...$("test-fields").querySelectorAll("input")];
  let path = operation.path;
  for (const input of inputs.filter(input => input.dataset.location === "path")) {
    path = path.replace("{" + input.name + "}", encodeURIComponent(input.value));
  }
  const url = new URL(path, apiOrigin);
  for (const input of inputs.filter(input => input.dataset.location === "query" && input.value)) url.searchParams.set(input.name, input.value);

  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  status.textContent = "Sending request…";
  output.hidden = true;
  try {
    const result = await fetch(url, { headers, signal: AbortSignal.timeout(15000) });
    const text = await result.text();
    status.textContent = "HTTP " + result.status;
    output.textContent = text;
    output.hidden = !text;
  } catch {
    status.textContent = "Unable to reach the API. Check your connection or copy the request to run it locally.";
  } finally {
    submit.disabled = false;
  }
}

$("reference-search").addEventListener("input", renderNav);
document.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    $("reference-search").focus();
  }
});
window.addEventListener("hashchange", openHash);
$("auth-scheme").addEventListener("change", selectScheme);
$("auth-value").addEventListener("input", () => state.credentials.set($("auth-scheme").value, $("auth-value").value.trim()));
$("auth-visibility").addEventListener("click", event => {
  const input = $("auth-value");
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  event.currentTarget.setAttribute("aria-pressed", String(show));
  event.currentTarget.setAttribute("aria-label", show ? "Hide credential" : "Show credential");
});
for (const button of document.querySelectorAll("[data-language]")) button.addEventListener("click", () => selectLanguage(button.dataset.language));
$("reference-more").addEventListener("change", event => selectLanguage(event.target.value || "shell"));
$("reference-client").addEventListener("change", renderExample);
$("copy-request").addEventListener("click", event => copyText($("request-code").textContent, event.currentTarget));
$("copy-markdown").addEventListener("click", event => {
  const operation = state.active;
  const body = $("operation-details").innerText;
  copyText("## " + operation.name + "\n\n" + body + "\n\n" + $("request-code").textContent, event.currentTarget);
});
for (const button of document.querySelectorAll("[data-test]")) button.addEventListener("click", openClient);
$("close-request").addEventListener("click", () => document.querySelector(".reference-dialog").close());
$("request-form").addEventListener("submit", sendRequest);
loadReference();
