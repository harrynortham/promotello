#!/usr/bin/env node
// Lists the businesses on one road using Google's official Places API (New)
// and writes them to a CSV file.
//
// Usage:
//   GOOGLE_MAPS_API_KEY=your-key node find-businesses.mjs "Gloucester Road" "Bristol"
//
// Options (after the road and town):
//   --all            keep results whose address is not on the road (marked in the on_road column)
//   --max=300        stop after this many API requests (default 300, so a run stays inside
//                    Google's 1,000 free Enterprise requests a month)
//   --out=file.csv   where to write (default: <road>-<town>.csv)
//   --known=file.csv compare against businesses you already have (an earlier output of this
//                    script, or an export of your leads). Adds a "new" column: yes / no.
//                    Matches on Google's place_id when the file has one, otherwise on
//                    business name + postcode. Use --only-new to drop the ones you have.
//
// Needs Node 18 or newer. No packages to install.

import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith("--"));
const flags = Object.fromEntries(
  args
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v] = a.slice(2).split("=");
      return [k, v ?? true];
    }),
);

const [road, town] = positional;
const apiKey = process.env.GOOGLE_MAPS_API_KEY;

if (!road || !town) {
  console.error('Usage: node find-businesses.mjs "Gloucester Road" "Bristol"');
  process.exit(1);
}
if (!apiKey) {
  console.error("Set GOOGLE_MAPS_API_KEY to your Google Maps Platform API key.");
  process.exit(1);
}

const maxRequests = Number(flags.max ?? 300);
const keepAll = Boolean(flags.all);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const outFile = typeof flags.out === "string" ? flags.out : `${slug(road)}-${slug(town)}.csv`;

// One search per kind of business. Google returns at most 60 results per
// search, so a single "businesses on X" search would miss most of a long road.
const kinds = [
  "cafe", "coffee shop", "restaurant", "takeaway", "pub", "bar", "bakery",
  "butcher", "fishmonger", "greengrocer", "deli", "supermarket",
  "convenience store", "newsagent", "off licence", "ice cream shop",
  "hairdresser", "barber", "beauty salon", "nail salon", "tattoo studio",
  "massage", "dentist", "optician", "pharmacy", "physiotherapist", "clinic",
  "gym", "yoga studio", "clothes shop", "charity shop", "vintage shop",
  "shoe shop", "gift shop", "book shop", "record shop", "florist", "jeweller",
  "furniture shop", "homeware shop", "hardware shop", "bike shop", "pet shop",
  "vet", "toy shop", "art gallery", "phone repair", "computer shop",
  "printer cartridge shop", "print shop", "dry cleaner", "launderette",
  "tailor", "shoe repair", "key cutting", "estate agent", "solicitor",
  "accountant", "garage", "car wash", "driving school", "nursery", "hotel",
  "cinema", "theatre", "shop", "business",
];

const fieldMask = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.addressComponents",
  "places.primaryType",
  "places.primaryTypeDisplayName",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.businessStatus",
  "places.googleMapsUri",
  "places.location",
  "nextPageToken",
].join(",");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;

async function search(body) {
  if (requests >= maxRequests) return null;
  requests += 1;
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": fieldMask,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    console.error(`\nGoogle returned ${res.status}:\n${await res.text()}`);
    process.exit(1);
  }
  return res.json();
}

const found = new Map();

for (const kind of kinds) {
  const body = {
    textQuery: `${kind} on ${road}, ${town}`,
    pageSize: 20,
    regionCode: "GB",
    languageCode: "en-GB",
  };
  let pageToken;
  let added = 0;

  do {
    const data = await search(pageToken ? { ...body, pageToken } : body);
    if (!data) break;
    for (const place of data.places ?? []) {
      if (!found.has(place.id)) {
        found.set(place.id, { place, foundBy: kind });
        added += 1;
      }
    }
    pageToken = data.nextPageToken;
    if (pageToken) await sleep(2000); // a page token takes a moment to become valid
  } while (pageToken);

  console.log(`${kind}: ${added} new (${found.size} total, ${requests} requests)`);
  if (requests >= maxRequests) {
    console.log(`Stopped at the ${maxRequests}-request limit. Raise it with --max=`);
    break;
  }
}

// --- Businesses you already have -------------------------------------------

function parseCsv(text) {
  const rows = [];
  let row = [], value = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (ch === '"') quoted = false;
      else value += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(value); value = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(value); value = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else value += ch;
  }
  row.push(value);
  if (row.some((v) => v !== "")) rows.push(row);
  return rows;
}

const normName = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/\b(ltd|limited|the)\b/g, "").replace(/[^a-z0-9]/g, "");
const postcodeIn = (s) =>
  (s.toUpperCase().match(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/) ?? [""])[0].replace(/\s/g, "");

const knownIds = new Set();
const knownNames = new Set();

if (typeof flags.known === "string") {
  const [header, ...lines] = parseCsv(readFileSync(flags.known, "utf8").replace(/^\uFEFF/, ""));
  const cols = header.map((h) => h.trim().toLowerCase());
  const idCol = cols.indexOf("place_id");
  const nameCol = cols.findIndex((h) => h.includes("name"));
  if (nameCol === -1 && idCol === -1) {
    console.error(`${flags.known} needs a column with "name" in its heading, or a place_id column.`);
    process.exit(1);
  }
  for (const line of lines) {
    if (idCol !== -1 && line[idCol]) knownIds.add(line[idCol]);
    if (nameCol !== -1 && line[nameCol]) {
      knownNames.add(normName(line[nameCol]) + "|" + postcodeIn(line.join(" ")));
    }
  }
  console.log(`\nComparing against ${lines.length} businesses in ${flags.known}`);
}

const isKnown = (row) =>
  knownIds.has(row.place_id) || knownNames.has(normName(row.name) + "|" + postcodeIn(row.postcode));

const roadLower = road.toLowerCase();
const townLower = town.toLowerCase();

const rows = [...found.values()]
  .map(({ place, foundBy }) => {
    const address = place.formattedAddress ?? "";
    const lower = address.toLowerCase();
    const postcode =
      place.addressComponents?.find((c) => c.types?.includes("postal_code"))?.longText ?? "";
    return {
      new: "",
      name: place.displayName?.text ?? "",
      address,
      postcode,
      type: place.primaryTypeDisplayName?.text ?? place.primaryType ?? "",
      phone: place.nationalPhoneNumber ?? "",
      website: place.websiteUri ?? "",
      status: place.businessStatus ?? "",
      on_road: lower.includes(roadLower) && lower.includes(townLower) ? "yes" : "no",
      google_maps_url: place.googleMapsUri ?? "",
      place_id: place.id,
      lat: place.location?.latitude ?? "",
      lng: place.location?.longitude ?? "",
      found_by: foundBy,
    };
  })
  .filter((row) => keepAll || row.on_road === "yes")
  .filter((row) => keepAll || row.status !== "CLOSED_PERMANENTLY")
  .map((row) => ({ ...row, new: flags.known ? (isKnown(row) ? "no" : "yes") : "" }))
  .filter((row) => !flags["only-new"] || row.new !== "no")
  .sort((a, b) => a.address.localeCompare(b.address, "en", { numeric: true }));

const columns = Object.keys(
  rows[0] ?? { new: "", name: "", address: "", postcode: "", type: "", phone: "", website: "" },
);
const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
const csv = [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join(
  "\r\n",
);

// The BOM makes Excel read accented names correctly.
writeFileSync(outFile, "﻿" + csv);

console.log(
  `\n${rows.length} businesses written to ${outFile} ` +
    `(${found.size} found before filtering, ${requests} API requests used).`,
);
