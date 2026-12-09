(() => {
  const app = document.querySelector("#university-app")
  if (!app) return

  const base = `/langjian-knowledge/static/universities/releases/${app.dataset.contentReleaseId}`
  const state = {
    index: null,
    geometry: null,
    province: "",
    allSchools: [],
    provinceSchools: [],
    filteredSchools: [],
    selectedSchool: "",
    mode: "query",
    provinceRequest: 0,
    schoolRequest: 0,
    searchTimer: 0,
    historyTimer: 0,
    composing: false,
    syncingFromUrl: false,
    lastUrl: `${location.pathname}${location.search}`,
  }

  const $ = (selector) => document.querySelector(selector)
  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[char])
  const statusText = (value) => ({
    verified: "已核验",
    partial: "部分核验",
    pending: "待补充",
    not_applicable: "不适用",
    not_collected: "尚未采集",
    "not-collected": "尚未采集",
    conflict: "存在冲突",
    source_unavailable: "来源失效",
  }[value] || value || "待补充")

  function safeHref(value) {
    try {
      const url = new URL(String(value || ""), location.origin)
      return url.protocol === "https:" ? url.href : ""
    } catch {
      return ""
    }
  }

  async function getJson(assetPath) {
    const response = await fetch(`${base}/${assetPath}`, { cache: "force-cache" })
    if (!response.ok) throw new Error(`资料加载失败（${response.status}）`)
    return response.json()
  }

  function selectedProvinceName() {
    if (!state.province) return "全国"
    return state.index?.provinces.find((item) => item.code === state.province)?.province ||
      state.index?.displayRegions?.find((item) => item.code === state.province)?.province ||
      "当前地区"
  }

  function serializeUrl(school = "") {
    const params = new URLSearchParams()
    const query = $("#school-search").value.trim()
    const level = $("#level-select").value
    const category = $("#category-select").value
    const tag = $("#tag-select").value
    if (state.province) params.set("province", state.province)
    if (query) params.set("q", query)
    if (level) params.set("level", level)
    if (category) params.set("category", category)
    if (tag) params.set("tag", tag)
    if (school) params.set("school", school)
    return `/langjian-knowledge/university-map/${params.size ? `?${params}` : ""}`
  }

  function writeHistory(method = "replace", school = "") {
    if (state.syncingFromUrl) return
    const next = serializeUrl(school)
    const current = `${location.pathname}${location.search}`
    if (next === current || next === state.lastUrl) return
    const writer = method === "push" ? "pushState" : "replaceState"
    history[writer]({ school: school || "", province: state.province }, "", next)
    state.lastUrl = next
  }

  function scheduleHistory(method = "replace", school = "", delay = 0) {
    clearTimeout(state.historyTimer)
    if (delay > 0) {
      state.historyTimer = setTimeout(() => writeHistory(method, school), delay)
      return
    }
    writeHistory(method, school)
  }

  function pathFor(geometry, project) {
    const ring = (points) => points.map((point, index) => `${index ? "L" : "M"}${project(point[0], point[1])}`).join("") + "Z"
    if (geometry.type === "Polygon") return geometry.coordinates.map(ring).join("")
    if (geometry.type === "MultiPolygon") return geometry.coordinates.flatMap((polygon) => polygon.map(ring)).join("")
    return ""
  }

  function displayLatitude(lat) {
    return lat < 18 ? 18 - (18 - lat) * 0.38 : lat
  }

  function renderGeometry() {
    const geo = state.geometry
    const svg = $("#province-map")
    if (!geo?.features?.length || !state.index || !svg) return
    const width = 1000
    const height = 720
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`)
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet")

    const byName = new Map(state.index.provinces.map((item) => [item.province, item]))
    const displayByName = new Map((state.index.displayRegions || []).map((item) => [item.province, item]))
    const renderableFeatures = geo.features.filter((feature) => {
      const name = feature.properties?.name || ""
      return byName.has(name) || displayByName.has(name)
    })

    const points = []
    const collect = (value) => {
      if (Array.isArray(value) && typeof value[0] === "number") points.push(value)
      else if (Array.isArray(value)) value.forEach(collect)
    }
    renderableFeatures.forEach((feature) => collect(feature.geometry?.coordinates))
    if (!points.length) return

    const lons = points.map((point) => point[0])
    const lats = points.map((point) => displayLatitude(point[1]))
    const minLon = Math.min(...lons)
    const maxLon = Math.max(...lons)
    const minLat = Math.min(...lats)
    const maxLat = Math.max(...lats)
    if (minLon === maxLon || minLat === maxLat) {
      $("#map-status").innerHTML = `<span class="error">地图几何范围异常；学校查询仍可使用。</span>`
      return
    }

    const midLat = 35 * Math.PI / 180
    const scaleX = Math.cos(midLat)
    const projected = points.map((point) => ({ x: point[0] * scaleX, y: displayLatitude(point[1]) }))
    const minX = Math.min(...projected.map((point) => point.x))
    const maxX = Math.max(...projected.map((point) => point.x))
    const pad = 30
    const usableW = width - pad * 2
    const usableH = height - pad * 2
    const scale = Math.min(usableW / (maxX - minX), usableH / (maxLat - minLat))
    const offsetX = (width - (maxX - minX) * scale) / 2
    const offsetY = (height - (maxLat - minLat) * scale) / 2
    const project = (lon, lat) => `${((lon * scaleX - minX) * scale + offsetX).toFixed(2)},${((maxLat - displayLatitude(lat)) * scale + offsetY).toFixed(2)}`
    svg.innerHTML = renderableFeatures.map((feature) => {
      const name = feature.properties?.name || ""
      const province = byName.get(name)
      const displayRegion = displayByName.get(name)
      const code = province?.code || displayRegion?.code || String(feature.properties?.adcode || "").slice(0, 2)
      const active = state.province === code
      const schoolCount = province?.schoolCount ?? displayRegion?.schoolCount ?? 0
      const label = province ? `${name}，${schoolCount}所高校` : `${name}，教育部内地目录外，待独立接入`
      const className = [active ? "active" : "", province ? "" : "out-of-catalogue"].filter(Boolean).join(" ")
      const dataAttr = province ? `data-province="${esc(code)}"` : `data-display-region="${esc(code)}"`
      return `<path class="${className}" ${dataAttr} tabindex="0" role="button" aria-label="${esc(label)}" d="${pathFor(feature.geometry, project)}"><title>${esc(label)}</title></path>`
    }).join("")

    document.querySelectorAll("#province-map [data-province]").forEach((path) => {
      const select = () => loadProvince(state.province === path.dataset.province ? "" : path.dataset.province)
      path.addEventListener("click", select)
      path.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          select()
        }
      })
    })
    document.querySelectorAll("#province-map [data-display-region]").forEach((path) => {
      const select = () => loadProvince(state.province === path.dataset.displayRegion ? "" : path.dataset.displayRegion)
      path.addEventListener("click", select)
      path.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          select()
        }
      })
    })
  }

  function renderProvinces() {
    const provinceButtons = state.index.provinces.map((item) =>
      `<button class="province ${state.province === item.code ? "active" : ""}" data-province="${item.code}" type="button"><strong>${esc(item.province)}</strong><small>${item.schoolCount} 所 · ${item.cityCount} 个城市条目</small></button>`,
    )
    const displayButtons = (state.index.displayRegions || []).map((item) =>
      `<button class="province display-region ${state.province === item.code ? "active" : ""}" data-province="${item.code}" type="button"><strong>${esc(item.province)}</strong><small>地区展示 · 学校待独立接入</small></button>`,
    )
    $("#province-grid").innerHTML = [...provinceButtons, ...displayButtons].join("")
    document.querySelectorAll("#province-grid [data-province]").forEach((button) => {
      button.addEventListener("click", () => loadProvince(state.province === button.dataset.province ? "" : button.dataset.province))
    })
  }

  function setDrawerMode(mode) {
    state.mode = mode
    app.dataset.drawerMode = mode
    $("#school-drawer").dataset.mode = mode
    $("#drawer-close").hidden = mode !== "reading"
    $("#drawer-content").hidden = mode !== "reading"
    $("#school-results").hidden = mode !== "query"
  }

  function renderSchools() {
    const displayRegion = state.index?.displayRegions?.find((item) => item.code === state.province)
    if (displayRegion) {
      state.filteredSchools = []
      $("#school-result-meta").textContent = `${displayRegion.province} · 教育部内地目录外`
      $("#school-results").innerHTML = `<div class="region-note"><strong>${esc(displayRegion.province)}</strong><p>${esc(displayRegion.note)}</p><p class="muted">后续如果接入港澳台高校，应进入独立数据集，不和教育部内地 3196 所目录混写。</p></div>`
      return
    }
    const query = $("#school-search").value.trim().toLocaleLowerCase("zh-CN")
    const level = $("#level-select").value
    const category = $("#category-select").value
    const tag = $("#tag-select").value
    const available = state.province ? state.provinceSchools : state.allSchools
    const rows = available.filter((item) =>
      (!query || item.name.toLocaleLowerCase("zh-CN").includes(query)) &&
      (!level || item.educationLevel === level) &&
      (!category || item.institutionCategory === category) &&
      (!tag || (item.classificationTags || []).some((schoolTag) => schoolTag.code === tag)))
    state.filteredSchools = rows

    if (state.mode === "query") $("#school-result-meta").textContent = `${selectedProvinceName()} · 匹配 ${rows.length} / ${available.length} 所`
    $("#school-results").innerHTML = rows.length
      ? rows.slice(0, 160).map((item) =>
        `<button class="school ${state.selectedSchool === item.universityId ? "active" : ""}" data-school="${item.universityId}" type="button"><span><strong>${esc(item.name)}</strong><small>${esc(item.province)} · ${esc(item.cityLabel)} · ${esc(item.educationLevel || "层次待补充")}</small>${renderCompactTags(item.classificationTags)}</span><span class="school-arrow">查看</span></button>`,
      ).join("")
      : `<p class="muted">没有匹配学校。请调整搜索词或筛选条件。</p>`

    document.querySelectorAll("#school-results [data-school]").forEach((button) => {
      button.addEventListener("click", () => openSchool(button.dataset.school))
    })
  }

  async function loadProvince(code, syncUrl = true) {
    const token = ++state.provinceRequest
    state.province = code || ""
    $("#map-status").textContent = "正在加载省市学校…"
    if (state.mode === "reading") showResults(false)
    const displayRegion = state.index?.displayRegions?.find((item) => item.code === state.province)
    if (displayRegion) {
      state.provinceSchools = []
      $("#province-select").value = state.province
      renderGeometry()
      renderProvinces()
      renderSchools()
      $("#map-status").textContent = `${displayRegion.province} · 地区展示 · 高校目录待独立接入`
      if (syncUrl) scheduleHistory("replace")
      return
    }
    try {
      const data = code ? await getJson(`provinces/${code}.json`) : null
      if (token !== state.provinceRequest) return
      if (data && Array.isArray(data.cities)) {
        state.provinceSchools = data.cities.flatMap((city) => city.schools)
      } else if (code) {
        // Static deployment fallback: global search index already contains all
        // public school summaries, so no per-province request is required.
        state.provinceSchools = state.allSchools.filter((item) => item.provinceCode === code)
      } else {
        state.provinceSchools = []
      }
      $("#province-select").value = state.province
      renderGeometry()
      renderProvinces()
      renderSchools()
      const provinceName = state.index.provinces.find((item) => item.code === code)?.province
      const count = code ? state.provinceSchools.length : state.index.schoolCount
      $("#map-status").textContent = code ? `${provinceName || "当前地区"} · ${count} 所高校` : `全国 · ${state.index.schoolCount} 所高校`
      if (syncUrl) scheduleHistory("replace")
    } catch (error) {
      if (token !== state.provinceRequest) return
      if (code && Array.isArray(state.allSchools)) {
        state.provinceSchools = state.allSchools.filter((item) => item.provinceCode === code)
        $("#province-select").value = state.province
        renderGeometry()
        renderProvinces()
        renderSchools()
        $("#map-status").textContent = `${selectedProvinceName()} · ${state.provinceSchools.length} 所高校`
        if (syncUrl) scheduleHistory("replace")
      } else {
        $("#map-status").innerHTML = `<span class="error">${esc(error.message)}</span>`
      }
    }
  }

  function sourceMap(school) {
    return new Map((school.sources || []).map((source) => [source.sourceId, source]))
  }

  function renderSourceRefs(refs, sources) {
    const uniqueRefs = [...new Set((refs || []).filter(Boolean))]
    const links = uniqueRefs.map((ref) => {
      const source = sources.get(ref)
      const href = safeHref(source?.url)
      if (!source || !href) return ""
      const meta = [source.publisher, source.publishedAt, source.retrievedAt ? `核验 ${source.retrievedAt}` : ""].filter(Boolean).join(" · ")
      return `<a href="${esc(href)}" target="_blank" rel="noopener"><span>${esc(source.title || source.publisher || ref)}</span><small>${esc(meta)}</small></a>`
    }).filter(Boolean)
    return links.length ? `<div class="paragraph-sources">${links.join("")}</div>` : ""
  }

  function renderCompactTags(tags) {
    const visible = (tags || []).filter((tag) => tag.group === "national_project").slice(0, 3)
    if (!visible.length) return ""
    return `<span class="tag-row">${visible.map((tag) => `<span class="school-tag tag-${esc(tag.code)}">${esc(tag.label)}</span>`).join("")}</span>`
  }

  function renderClassification(school) {
    const classification = school.classification
    if (!classification?.tags?.length) return ""
    const tagHtml = classification.tags.map((tag) =>
      `<span class="school-tag tag-${esc(tag.code)}" title="${esc(tag.note || "")}">${esc(tag.label)}</span>`,
    ).join("")
    const sourceLinks = (classification.sources || []).map((source) => {
      const href = safeHref(source.url || source.pageUrl)
      if (!href) return ""
      const meta = [source.publisher, source.date].filter(Boolean).join(" · ")
      return `<a href="${esc(href)}" target="_blank" rel="noopener"><span>${esc(source.title || source.publisher || source.sourceId)}</span><small>${esc(meta)}</small></a>`
    }).filter(Boolean).join("")
    const admission = classification.admissionBatch
      ? `<p class="note">招生批次：${esc(statusText(classification.admissionBatch.status))}。${esc(classification.admissionBatch.note || "")}</p>`
      : ""
    return `<section class="block classification-block"><h3>学校标签</h3><div class="tag-cloud">${tagHtml}</div>${admission}${sourceLinks ? `<div class="source-list compact-source-list">${sourceLinks}</div>` : ""}</section>`
  }

  function renderDocument(school) {
    const documentData = school.document
    if (!documentData?.sections?.length) return ""
    const sources = sourceMap(school)
    const sections = documentData.sections.map((section) => {
      const sectionId = `section-${esc(section.sectionId)}`
      const paragraphs = section.paragraphs.map((paragraph) =>
        `<p>${esc(paragraph.text)}</p><p class="locator">定位：${esc(paragraph.locator)}</p>${renderSourceRefs(paragraph.sourceRefs, sources)}`,
      ).join("")
      return `<section class="detail-section" id="${sectionId}"><h3>${esc(section.heading)}</h3>${paragraphs}</section>`
    }).join("")
    const toc = documentData.sections.map((section) =>
      `<a href="#section-${esc(section.sectionId)}">${esc(section.heading)}</a>`,
    ).join("")
    const missing = documentData.missingSections?.length
      ? `<div class="missing-box"><strong>待补资料</strong><ul>${documentData.missingSections.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></div>`
      : ""
    return `<article class="school-document"><div class="document-summary"><p>${esc(documentData.summary || "")}</p><span>${esc(statusText(documentData.status))} · ${Number(documentData.wordCount || 0)} 字</span></div><nav class="document-toc" aria-label="学校资料目录">${toc}</nav>${missing}${sections}</article>`
  }

  function renderLegacyField(field, fallback = "暂无官方证据") {
    const value = field?.value || (Array.isArray(field?.items) && field.items.length ? field.items : "")
    if (!value) return `<span class="status-not-collected">${esc(fallback)}</span>`
    const list = Array.isArray(value)
      ? value.map((item) => {
        const title = item.label || item.name || item.campusName || item.officialDesignation || ""
        const body = item.value || item.address || (Array.isArray(item.names) ? item.names.join("、") : "")
        return `<p>${title ? `<strong>${esc(title)}：</strong>` : ""}${esc(body || item)}</p>${item.locator ? `<p class="locator">定位：${esc(item.locator)}</p>` : ""}`
      }).join("")
      : esc(value)
    return `<span class="badge">${esc(statusText(field.status))}</span><div>${list}</div>${field.note ? `<p class="note">${esc(field.note)}</p>` : ""}`
  }

  function renderFallbackDetail(school) {
    return `<section class="block"><h3>学校概况</h3>${renderLegacyField(school.overview)}</section><section class="block"><h3>校区与地址</h3>${renderLegacyField(school.campuses)}</section><section class="block"><h3>优势专业与学科证据</h3>${renderLegacyField(school.strengthEvidence)}</section><section class="block"><h3>本科专业证据</h3>${renderLegacyField(school.undergraduateProgramEvidence)}</section>`
  }

  function renderAllSources(school) {
    const links = (school.sources || []).map((source) => {
      const href = safeHref(source.url)
      if (!href) return ""
      const meta = [source.publisher, source.publishedAt, source.retrievedAt ? `核验 ${source.retrievedAt}` : ""].filter(Boolean).join(" · ")
      return `<a href="${esc(href)}" target="_blank" rel="noopener"><span>${esc(source.title || source.publisher || source.url)}</span><small>${esc(meta)}</small></a>`
    }).filter(Boolean)
    return `<section class="block sources-block"><h3>资料来源</h3><div class="source-list">${links.join("") || "<span class=\"muted\">暂无来源</span>"}</div></section>`
  }

  function showResults(syncUrl = false, focusSearch = false) {
    state.selectedSchool = ""
    $("#drawer-title").textContent = "学校查询"
    setDrawerMode("query")
    renderSchools()
    if (syncUrl) scheduleHistory("replace")
    if (focusSearch) $("#school-search").focus()
  }

  async function openSchool(id, push = true) {
    const token = ++state.schoolRequest
    state.selectedSchool = id
    $("#drawer-title").textContent = "学校资料"
    setDrawerMode("reading")
    renderSchools()
    const content = $("#drawer-content")
    content.innerHTML = `<p class="muted">正在加载官方资料…</p>`
    try {
      let school
      try {
        school = await getJson(`schools/${id}.json`)
      } catch (detailError) {
        const summary = state.allSchools.find((item) => item.universityId === id)
        if (!summary) throw detailError
        school = {
          ...summary,
          officialWebsite: summary.officialWebsite ? { value: summary.officialWebsite } : null,
          sources: [],
        }
      }
      if (token !== state.schoolRequest) return
      const officialHref = safeHref(school.officialWebsite?.value)
      const detailHref = `/langjian-knowledge/university-map/?school=${encodeURIComponent(school.universityId)}`
      $("#school-result-meta").textContent = `${school.province || "地域待补"} · ${statusText(school.researchStatus)}`
      content.innerHTML = `<div class="school-hero"><div><h2>${esc(school.name)}</h2><p class="muted">${esc(school.province)} · ${esc(school.city || "所在地待补充")} · ${esc(school.pilotType || "官方资料")}</p></div><a class="detail-open" href="${esc(detailHref)}">独立打开</a></div><div class="detail-grid"><div><span>学校类型</span><b>${esc(school.institutionCategory)}</b></div><div><span>办学层次</span><b>${esc(school.educationLevel || "待补充")}</b></div><div><span>主管部门</span><b>${esc(school.supervisingAuthority || "待补充")}</b></div><div><span>资料状态</span><b>${esc(statusText(school.researchStatus))}</b></div></div>${renderClassification(school)}${officialHref ? `<p><a href="${esc(officialHref)}" target="_blank" rel="noopener">访问学校官网</a></p>` : ""}${renderDocument(school) || renderFallbackDetail(school)}${renderAllSources(school)}`
      if (push) scheduleHistory("push", id)
      content.querySelector("h2")?.focus?.()
    } catch (error) {
      content.innerHTML = `<p class="error">${esc(error.message)}。请稍后重试。</p>`
    }
  }

  async function restoreFromUrl() {
    const params = new URLSearchParams(location.search)
    state.syncingFromUrl = true
    $("#school-search").value = params.get("q") || ""
    $("#level-select").value = params.get("level") || ""
    $("#category-select").value = params.get("category") || ""
    $("#tag-select").value = params.get("tag") || ""
    await loadProvince(params.get("province") || "", false)
    state.syncingFromUrl = false
    state.lastUrl = `${location.pathname}${location.search}`
    const school = params.get("school") || app.dataset.universityId || ""
    if (school) await openSchool(school, false)
    else showResults(false)
  }

  function setupFilters() {
    $("#school-search").addEventListener("compositionstart", () => { state.composing = true })
    $("#school-search").addEventListener("compositionend", () => {
      state.composing = false
      if (state.mode === "reading") showResults(false)
      renderSchools()
      scheduleHistory("replace", "", 350)
    })
    $("#school-search").addEventListener("input", () => {
      if (state.composing) return
      if (state.mode === "reading") showResults(false)
      renderSchools()
      scheduleHistory("replace", "", 350)
    })
    $("#level-select").addEventListener("change", () => {
      if (state.mode === "reading") showResults(false)
      renderSchools()
      scheduleHistory("replace")
    })
    $("#category-select").addEventListener("change", () => {
      if (state.mode === "reading") showResults(false)
      renderSchools()
      scheduleHistory("replace")
    })
    $("#tag-select").addEventListener("change", () => {
      if (state.mode === "reading") showResults(false)
      renderSchools()
      scheduleHistory("replace")
    })
    $("#province-select").addEventListener("change", (event) => loadProvince(event.target.value))
    $("#drawer-close").addEventListener("click", () => showResults(true, true))
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.mode === "reading") showResults(true, true)
    })
    window.addEventListener("popstate", restoreFromUrl)
  }

  async function start() {
    try {
      const [index, global] = await Promise.all([getJson("index.json"), getJson("search/global.json")])
      state.index = index
      state.allSchools = global.schools || []
      $("#province-select").insertAdjacentHTML("beforeend", index.provinces.map((item) => `<option value="${item.code}">${esc(item.province)}</option>`).join(""))
      if (index.displayRegions?.length) {
        $("#province-select").insertAdjacentHTML("beforeend", `<optgroup label="港澳台地区展示">${index.displayRegions.map((item) => `<option value="${item.code}">${esc(item.province)}（待接入）</option>`).join("")}</optgroup>`)
      }
      $("#level-select").insertAdjacentHTML("beforeend", [...new Set(state.allSchools.map((item) => item.educationLevel).filter(Boolean))].sort().map((item) => `<option>${esc(item)}</option>`).join(""))
      $("#category-select").insertAdjacentHTML("beforeend", [...new Set(state.allSchools.map((item) => item.institutionCategory).filter(Boolean))].sort().map((item) => `<option>${esc(item)}</option>`).join(""))
      const tagOrder = ["project_985", "project_211", "double_first_class_round2", "level_bachelor", "level_vocational", "level_adult"]
      const tagDefinitions = index.tagDefinitions || {}
      const tagCounts = index.tagCounts || {}
      $("#tag-select").insertAdjacentHTML("beforeend", tagOrder
        .filter((code) => tagDefinitions[code]?.filterable && tagCounts[code] > 0)
        .map((code) => `<option value="${esc(code)}">${esc(tagDefinitions[code].label)}（${esc(tagCounts[code])}）</option>`)
        .join(""))
      setupFilters()
      await restoreFromUrl()
      try {
        state.geometry = await getJson("geometry/china-provinces.geo.json")
        renderGeometry()
      } catch {
        $("#map-status").innerHTML = `<span class="error">地图资料加载失败；学校查询仍可使用。</span>`
      }
    } catch (error) {
      $("#map-status").innerHTML = `<span class="error">${esc(error.message)}。请刷新后重试。</span>`
      $("#school-result-meta").textContent = "学校名单暂时无法加载"
    }
  }

  start()
})()
