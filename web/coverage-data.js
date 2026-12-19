// Group only records in this disclosure snapshot, never amounts or unique contracts.
export function disclosureYear(row) {
  return String(row.contractDate || row.period || "").match(/^20\d{2}/)?.[0] || "";
}

export function coverageSummary(records) {
  const groups = new Map(), years = new Set();
  for (const record of records) {
    const agency = record.agency || "";
    const year = disclosureYear(record);
    if (year) years.add(year);
    if (!groups.has(agency)) groups.set(agency, {agency, counts:Object.create(null), kinds:Object.create(null), total:0});
    const group = groups.get(agency);
    group.total++;
    group.counts[year] = (group.counts[year] || 0) + 1;
    const kind = ["lot", "line", "summary"].includes(record.kind) ? record.kind : "other";
    group.kinds[kind] = (group.kinds[kind] || 0) + 1;
  }
  const sorted = [...groups.values()].sort((a,b) => b.total-a.total || a.agency.localeCompare(b.agency,"en"));
  const columns = [...years].sort();
  const unknown = sorted.reduce((sum,g)=>sum+(g.counts[""]||0),0);
  if (unknown) columns.push("");
  return {
    groups: sorted, columns, total: records.length, unknown,
    totals: Object.fromEntries(columns.map(y=>[y,sorted.reduce((sum,g)=>sum+(g.counts[y]||0),0)])),
  };
}

export function officialReportLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
