const directory = document.querySelector("#docs-directory");
const resultStatus = document.querySelector("#docs-results");
const groupSelect = document.querySelector("#docs-group");
const searchInput = document.querySelector("#docs-search");

const methods = new Set(["get", "post", "put", "patch", "delete", "options", "head", "trace"]);
const publicSpec = "https://api.ezvid.net/openapi.json";

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function fetchSpec(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`OpenAPI request failed: ${response.status}`);
  const spec = await response.json();
  if (!spec.openapi || !spec.paths || !Object.keys(spec.paths).length) throw new Error("Invalid OpenAPI document");
  return spec;
}

function schemaText(schema) {
  if (!schema) return "";
  if (schema.$ref) return schema.$ref.split("/").at(-1);
  if (schema.type === "array") return `array of ${schemaText(schema.items) || "items"}`;
  return schema.type || (schema.enum ? "enum" : "");
}

function appendSchema(parent, schema) {
  if (!schema) return;
  parent.append(element("pre", JSON.stringify(schema, null, 2), "docs-schema"));
}

function renderOperation(entry, spec) {
  const { method, route, operation, id } = entry;
  const details = element("details", "", "docs-operation");
  details.id = id;
  const name = operation.summary || operation.operationId || route;
  const summary = element("summary");
  const header = element("span", "", "docs-operation-title");
  header.append(
    element("span", method.toUpperCase(), "docs-method"),
    element("code", route),
    element("span", name, "docs-operation-label"),
  );
  summary.append(header);
  details.append(summary);

  details.addEventListener("toggle", () => {
    if (!details.open || details.children.length > 1) return;
    const body = element("div", "", "docs-operation-body");
    const permalink = element("a", "Link to endpoint", "guide-label");
    permalink.href = `#${id}`;
    body.append(permalink);
    if (operation.description) body.append(element("p", operation.description));

    const security = operation.security ?? spec.security ?? [];
    const schemes = [...new Set(security.flatMap(option => Object.keys(option)))];
    if (schemes.length) {
      const labels = schemes.map(scheme => spec.components?.securitySchemes?.[scheme]?.name || scheme);
      body.append(element("p", `Authentication: ${labels.join(", ")}`));
    }

    if (entry.parameters.length) {
      body.append(element("h3", "Parameters"));
      const parameters = element("dl", "", "docs-parameters");
      for (const parameter of entry.parameters) {
        const item = element("div");
        const title = element("dt");
        title.append(element("code", parameter.name), element("span", [
          parameter.in, schemaText(parameter.schema), parameter.required ? "required" : "optional",
        ].filter(Boolean).join(" · "), "guide-label"));
        const definition = element("dd");
        if (parameter.description) definition.append(element("p", parameter.description));
        const schema = parameter.schema || {};
        if (schema.default !== undefined) definition.append(element("p", `Default: ${schema.default}`));
        if (schema.enum?.length) definition.append(element("p", `Allowed values: ${schema.enum.join(", ")}`));
        item.append(title, definition);
        parameters.append(item);
      }
      body.append(parameters);
    }

    if (operation.requestBody) {
      body.append(element("h3", "Request body"));
      if (operation.requestBody.description) body.append(element("p", operation.requestBody.description));
      for (const [type, content] of Object.entries(operation.requestBody.content || {})) {
        body.append(element("code", type));
        appendSchema(body, content.schema);
      }
    }

    body.append(element("h3", "Responses"));
    const responses = element("dl", "", "docs-parameters");
    for (const [code, response] of Object.entries(operation.responses || {})) {
      const item = element("div");
      const description = element("dd", response.description || "");
      for (const [type, content] of Object.entries(response.content || {})) {
        description.append(element("code", type));
        appendSchema(description, content.schema);
      }
      item.append(element("dt", code), description);
      responses.append(item);
    }
    body.append(responses);
    details.append(body);
  });
  return details;
}

function showReference(spec) {
  const groups = new Map();
  const byId = new Map();
  for (const [route, pathItem] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (!methods.has(method)) continue;
      const id = `endpoint-${operation.operationId || `${method}-${route.replace(/[^a-z0-9]+/gi, "-")}`}`;
      const group = operation.tags?.[0] || "Other";
      const parameters = [...(pathItem.parameters || []), ...(operation.parameters || [])];
      const searchable = [method, route, group, operation.summary, operation.operationId, ...parameters.map(parameter => parameter.name)].join(" ").toLowerCase();
      const entry = { id, route, method, operation, parameters, group, searchable };
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(entry);
      byId.set(id, entry);
    }
  }

  const orderedGroups = [...groups].sort(([a], [b]) => a.localeCompare(b));
  for (const [name] of orderedGroups) groupSelect.add(new Option(name, name));
  document.querySelector(".docs-filters").hidden = false;

  function render() {
    const terms = searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const selected = groupSelect.value;
    let count = 0;
    const sections = document.createDocumentFragment();
    for (const [name, entries] of orderedGroups) {
      if (selected && name !== selected) continue;
      const matches = entries.filter(entry => terms.every(term => entry.searchable.includes(term)));
      if (!matches.length) continue;
      count += matches.length;
      const group = element("details", "", "docs-group");
      group.dataset.group = name;
      const summary = element("summary");
      summary.append(element("span", name), element("span", String(matches.length), "guide-label"));
      group.append(summary);
      const list = element("div", "", "docs-group-body");
      group.append(list);
      function populate() {
        if (!list.childElementCount) list.append(...matches.map(entry => renderOperation(entry, spec)));
      }
      group.addEventListener("toggle", () => {
        if (group.open) populate();
      });
      if (selected || terms.length) {
        group.open = true;
        populate();
      }
      sections.append(group);
    }
    directory.replaceChildren(sections);
    resultStatus.textContent = count
      ? `${count} of ${byId.size} endpoints`
      : "No endpoints match your search.";
  }

  function openPermalink() {
    const entry = byId.get(location.hash.slice(1));
    if (!entry) return;
    groupSelect.value = entry.group;
    searchInput.value = "";
    render();
    const operation = document.getElementById(entry.id);
    operation.open = true;
    operation.scrollIntoView({ block: "start" });
  }

  searchInput.addEventListener("input", render);
  groupSelect.addEventListener("change", render);
  window.addEventListener("hashchange", openPermalink);
  render();
  openPermalink();
}

async function loadReference() {
  try {
    const spec = await fetchSpec(publicSpec, { signal: AbortSignal.timeout(3500) })
      .catch(() => fetchSpec("assets/ezvid/openapi.json"));
    showReference(spec);
  } catch {
    resultStatus.textContent = "The endpoint directory could not load. ";
    const link = element("a", "Open the official API reference");
    link.href = "https://api.ezvid.net/docs#description/introduction";
    resultStatus.append(link);
  }
}

loadReference();
