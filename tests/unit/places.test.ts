import assert from "node:assert/strict";
import { test } from "node:test";

import { NEAREST_CITY_KM, citiesWithTown, cityForVisitor, nearestCity } from "@/lib/geo";
import { listPlaces } from "@/lib/places/names";

test("listPlaces names up to five places, then says the UK", () => {
    assert.equal(listPlaces([]), "");
    assert.equal(listPlaces(["Bristol"]), "Bristol");
    assert.equal(listPlaces(["Bristol", "Bath"]), "Bristol and Bath");
    assert.equal(listPlaces(["Bristol", "Bath", "Wells"]), "Bristol, Bath and Wells");
    assert.equal(
        listPlaces(["Bristol", "Bath", "Wells", "Frome", "Leeds"]),
        "Bristol, Bath, Wells, Frome and Leeds",
    );
    // Past five it stops naming and stops counting. A count would be
    // stale the moment a business in a new council signs up, which now
    // happens without anybody adding anything.
    assert.equal(listPlaces(["A", "B", "C", "D", "E", "F"]), "the UK");
    assert.equal(listPlaces(Array.from({ length: 212 }, (_, i) => `Place ${i}`)), "the UK");
});

test("it reads as a sentence after a preposition, at every size", () => {
    for (const names of [["Bristol"], ["Bristol", "Bath"], ["A", "B", "C", "D", "E", "F"]]) {
        const sentence = `Offers in ${listPlaces(names)}`;

        assert.doesNotMatch(sentence, /\s{2}|,$| and$/);
        assert.doesNotMatch(sentence, /your area/i);
    }
});

const cities = [
    { slug: "bristol", areas: ["Clifton", "City Centre", "Bedminster"] },
    { slug: "bath", areas: ["City Centre", "Keynsham", "Widcombe"] },
];

test("a detected town is matched to the city whose area it is", () => {
    assert.deepEqual(citiesWithTown(cities, "Keynsham").map((city) => city.slug), ["bath"]);
    assert.deepEqual(citiesWithTown(cities, "clifton").map((city) => city.slug), ["bristol"]);
    // Spacing and case from the header shouldn't matter.
    assert.deepEqual(citiesWithTown(cities, "  WIDCOMBE ").map((city) => city.slug), ["bath"]);
});

test("a town name that two cities share settles nothing", () => {
    // Both have a City Centre, so the caller falls back to distance.
    assert.equal(citiesWithTown(cities, "City Centre").length, 2);
});

test("an unknown or empty town matches no city", () => {
    assert.deepEqual(citiesWithTown(cities, "London"), []);
    assert.deepEqual(citiesWithTown(cities, "   "), []);
});

// The header's town is not always one of our areas. Leeds has no area
// called Leeds, and a city that was renamed still answers to the council
// it came from.
test("a town matches a city's own name, and the names it used to have", () => {
    const named = [
        { slug: "leeds", name: "Leeds", aliases: [], areas: ["Headingley"] },
        { slug: "bath", name: "Bath", aliases: ["Bath and North East Somerset"], areas: ["Keynsham"] },
    ];

    assert.deepEqual(citiesWithTown(named, "Leeds").map((city) => city.slug), ["leeds"]);
    assert.deepEqual(citiesWithTown(named, "  leeds ").map((city) => city.slug), ["leeds"]);
    assert.deepEqual(
        citiesWithTown(named, "Bath and North East Somerset").map((city) => city.slug),
        ["bath"],
    );
    // Punctuation and spacing from the header are not differences.
    assert.deepEqual(citiesWithTown(named, "bath-and-north-east-somerset").map((city) => city.slug), ["bath"]);
    assert.deepEqual(citiesWithTown(named, "Sheffield"), []);
});

// No radius each: one number serves every city now that there is a city
// per council (NEAREST_CITY_KM in lib/geo.ts).
const located = [
    { slug: "bristol", areas: ["Clifton", "City Centre"], latitude: 51.4545, longitude: -2.5879, name: "Bristol" },
    { slug: "bath", areas: ["City Centre", "Keynsham"], latitude: 51.3811, longitude: -2.359, name: "Bath" },
];

test("a town between two cities goes to the city it belongs to", () => {
    // Keynsham is 8km from Bristol's centre and 10km from Bath's, so distance
    // alone would say Bristol. It is one of Bath's areas.
    assert.equal(cityForVisitor(located, "Keynsham", 51.4142, -2.4986)?.slug, "bath");
});

test("without a town match, the nearest city centre wins", () => {
    assert.equal(cityForVisitor(located, "Somewhere Else", 51.4545, -2.5879)?.slug, "bristol");
    assert.equal(cityForVisitor(located, null, 51.3811, -2.359)?.slug, "bath");
});

test("a town name that matches an area far away is ignored", () => {
    // A "Keynsham" 300km north is not Bath's Keynsham, and is in no city.
    assert.equal(cityForVisitor(located, "Keynsham", 54.0, -2.4986), null);
});

test("a town name alone still places someone when there is no position", () => {
    assert.equal(cityForVisitor(located, "Clifton", null, null)?.slug, "bristol");
});

test("nobody is placed outside every city", () => {
    assert.equal(cityForVisitor(located, "London", 51.5074, -0.1278), null);
    assert.equal(cityForVisitor(located, null, null, null), null);
});

test("one radius, and it is the same for every city", () => {
    // Bristol's centre, then NEAREST_CITY_KM north of it, then past it.
    const inside = 51.4545 + (NEAREST_CITY_KM - 1) / 111;
    const outside = 51.4545 + (NEAREST_CITY_KM + 1) / 111;

    assert.equal(nearestCity(located, inside, -2.5879)?.slug, "bristol");
    assert.equal(nearestCity(located, outside, -2.5879), null);
});
