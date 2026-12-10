import { on } from "./when.mjs";

// Fictional Bristol businesses used to populate the site before launch.
// Names are invented. Addresses use real streets without house numbers so a
// listing never points at a real shop. Photos are Unsplash photo IDs
// (unsplash.com/photos/<id>), all under the Unsplash License.

// Real full postcodes, because the postcode is now what decides which
// city and council a location is filed under: an invented one cannot be
// looked up, so the business would sit unfiled (20270508090000). Checked
// against postcodes.io; four of these were made up and had to be
// replaced.
const areas = {
    harbourside: { region: "Harbourside", postal_code: "BS1 5DB", latitude: 51.4497, longitude: -2.5986 },
    stokesCroft: { region: "Stokes Croft", postal_code: "BS1 3QY", latitude: 51.4632, longitude: -2.5893 },
    gloucesterRoad: { region: "Gloucester Road", postal_code: "BS7 8AE", latitude: 51.4761, longitude: -2.5902 },
    bishopston: { region: "Bishopston", postal_code: "BS7 8NE", latitude: 51.4802, longitude: -2.5879 },
    clifton: { region: "Clifton", postal_code: "BS8 4AA", latitude: 51.4561, longitude: -2.6199 },
    cotham: { region: "Cotham", postal_code: "BS6 6DF", latitude: 51.4641, longitude: -2.6003 },
    redland: { region: "Redland", postal_code: "BS6 6AF", latitude: 51.4719, longitude: -2.6052 },
    montpelier: { region: "Montpelier", postal_code: "BS6 5EA", latitude: 51.4672, longitude: -2.5868 },
    kingsdown: { region: "Kingsdown", postal_code: "BS2 8EN", latitude: 51.4623, longitude: -2.5939 },
    oldMarket: { region: "Old Market", postal_code: "BS2 0EZ", latitude: 51.4561, longitude: -2.5806 },
    stPhilips: { region: "St Philips", postal_code: "BS2 0PA", latitude: 51.4519, longitude: -2.5731 },
    easton: { region: "Easton", postal_code: "BS5 6DE", latitude: 51.4631, longitude: -2.5652 },
    bedminster: { region: "Bedminster", postal_code: "BS3 4LS", latitude: 51.4402, longitude: -2.6003 },
    southville: { region: "Southville", postal_code: "BS3 1AU", latitude: 51.4433, longitude: -2.6048 },
    fishponds: { region: "Fishponds", postal_code: "BS16 3RP", latitude: 51.4803, longitude: -2.5302 },
};

// [opens, closes] per day, Sunday first; null means closed.
const hours = {
    cafe: [["08:00", "16:00"], ["07:30", "17:00"], ["07:30", "17:00"], ["07:30", "17:00"], ["07:30", "17:00"], ["07:30", "17:00"], ["08:00", "17:00"]],
    bakery: [["08:00", "14:00"], null, ["07:30", "16:00"], ["07:30", "16:00"], ["07:30", "16:00"], ["07:30", "16:00"], ["07:30", "15:00"]],
    restaurant: [["12:00", "21:00"], null, ["17:00", "22:00"], ["17:00", "22:00"], ["17:00", "22:00"], ["12:00", "23:00"], ["12:00", "23:00"]],
    bar: [["12:00", "22:00"], ["16:00", "23:00"], ["16:00", "23:00"], ["16:00", "23:00"], ["16:00", "23:00"], ["12:00", "23:30"], ["12:00", "23:30"]],
    leisure: [["10:00", "20:00"], ["12:00", "22:00"], ["12:00", "22:00"], ["12:00", "22:00"], ["12:00", "22:00"], ["10:00", "22:00"], ["10:00", "22:00"]],
    shop: [["11:00", "16:00"], ["10:00", "18:00"], ["10:00", "18:00"], ["10:00", "18:00"], ["10:00", "18:00"], ["10:00", "18:00"], ["09:30", "18:00"]],
    salon: [null, null, ["09:00", "18:00"], ["09:00", "18:00"], ["09:00", "20:00"], ["09:00", "18:00"], ["09:00", "17:00"]],
    studio: [["09:00", "13:00"], ["07:00", "21:00"], ["07:00", "21:00"], ["07:00", "21:00"], ["07:00", "21:00"], ["07:00", "19:00"], ["08:00", "14:00"]],
    workshop: [null, ["08:30", "17:30"], ["08:30", "17:30"], ["08:30", "17:30"], ["08:30", "17:30"], ["08:30", "17:30"], ["09:00", "16:00"]],
    stay: [["07:00", "22:00"], ["07:00", "22:00"], ["07:00", "22:00"], ["07:00", "22:00"], ["07:00", "22:00"], ["07:00", "22:00"], ["07:00", "22:00"]],
};

export const sampleBusinesses = [
    // Food & drink
    {
        name: "Harbour Grind",
        stampCard: { stampsRequired: 8, reward: "A free coffee of your choice" },
        category: "cafes-coffee",
        tagline: "Roasted out the back, poured out the front.",
        description: "A small-batch roastery and café on the water, roasting beans on site every Tuesday. Expect flat whites, seasonal filter coffee and pastries from the bakery up the road.",
        street: "Narrow Quay", area: areas.harbourside, hours: hours.cafe,
        website_url: null, logo: { color: "#3B2A20", accent: "#E8C9A0" },
        offers: [
            { title: "Free pastry with any hot drink before 10am", discount: "Free pastry", description: "Start the day right: grab any coffee or tea before 10am and choose a pastry from the counter on us.", days: on.weekdays, until: "10:00", photo: "N76Cadq2wQs", maxRedemptions: 150 },
            { title: "Half-price bags of house beans", discount: "50% off", description: "Take home a 250g bag of our house espresso or seasonal filter roast for half the usual price.", photo: "TD4DBagg2wE", maxRedemptions: 40 },
        ],
    },
    {
        name: "Little Loaf",
        stampCard: { stampsRequired: 6, reward: "A free loaf of sourdough" },
        category: "bakeries",
        tagline: "Sourdough from five in the morning.",
        description: "A neighbourhood bakery baking sourdough, focaccia and cinnamon buns from 5am. Loaves usually sell out by lunchtime on Saturdays.",
        street: "Gloucester Road", area: areas.gloucesterRoad, hours: hours.bakery,
        logo: { color: "#C8553D", accent: "#FFF1E0" },
        offers: [
            { title: "20% off sourdough loaves", discount: "20% off", description: "Our country sourdough, seeded rye and spelt loaves, all 20% off when you show your code at the till.", days: on.tueFri, photo: "3BTqX4NJqXg" },
            { title: "Free cinnamon bun with any coffee", discount: "Free bun", description: "Buy any coffee and get one of our cardamom-spiced cinnamon buns free.", days: on.sat, photo: "n49BjsFf5dI", maxRedemptions: 100 },
        ],
    },
    {
        name: "Forno Rosso",
        stampCard: { stampsRequired: 8, reward: "A free pizza" },
        category: "restaurants",
        tagline: "Ninety seconds in a very hot oven.",
        description: "Neapolitan-style pizza from a wood-fired oven, with a short list of natural wines and house-made tiramisu.",
        street: "Stokes Croft", area: areas.stokesCroft, hours: hours.restaurant,
        logo: { color: "#B3261E", accent: "#FFE7C2" },
        offers: [
            { title: "Two pizzas for £20, Tuesday to Thursday", discount: "2 for £20", description: "Any two pizzas from the main menu for £20, eat in or takeaway.", days: on.tueThu, from: "17:00", photo: "MQUqbmszGGM" },
            { title: "Free garlic bread with any order", discount: "Free side", description: "Add our wood-fired garlic bread to any order at no extra cost.", photo: "L_xJ6LzGrv8" },
        ],
    },
    {
        name: "Tidewater Taproom",
        stampCard: { stampsRequired: 10, reward: "A free pint" },
        category: "pubs-bars",
        tagline: "Twelve lines, and the board changes weekly.",
        description: "An independent brewery taproom with twelve lines of house and guest beers, board games behind the bar and a dog-friendly beer garden.",
        street: "North Street", area: areas.bedminster, hours: hours.bar,
        logo: { color: "#1F4E5F", accent: "#F4C95D" },
        offers: [
            { title: "£1 off every pint, 5pm to 7pm", discount: "£1 off pints", description: "Our happy hour on every draught beer, including guest lines.", days: on.weekdays, from: "17:00", until: "19:00", photo: "VJXLzQi5TlE" },
            { title: "Tasting flight of four beers for £8", discount: "Flight for £8", description: "Four third-pints of your choice from the current tap list, served on a paddle.", photo: "vt0O0Av96R4" },
        ],
    },
    {
        name: "Scoop Theory",
        stampCard: { stampsRequired: 8, reward: "A free double scoop" },
        category: "ice-cream-desserts",
        tagline: "Made this morning, gone by Sunday.",
        description: "Small-batch gelato made every morning with milk from a Somerset dairy. Around sixteen flavours, always two vegan.",
        street: "Princess Victoria Street", area: areas.clifton, hours: hours.cafe,
        logo: { color: "#E07A9A", accent: "#FFF6E9" },
        offers: [
            { title: "Second scoop free", discount: "Free scoop", description: "Order a single scoop in a cup or cone and we'll add a second flavour on the house.", days: on.monThu, photo: "xewRy41D0TM", maxRedemptions: 200 },
            { title: "Kids' cones for £1 on Sundays", discount: "£1 cones", description: "Any single-scoop kids' cone for £1 every Sunday.", days: on.sun, photo: "zbABzsqek9k" },
        ],
    },

    // Things to do
    {
        name: "Granite & Grip",
        category: "fitness-sport",
        tagline: "Two hundred problems, reset every week.",
        description: "A bouldering centre with over 200 problems reset every week, a kids' wall, a training area and a café upstairs.",
        street: "Feeder Road", area: areas.stPhilips, hours: hours.leisure,
        logo: { color: "#2E3A59", accent: "#9BE15D" },
        offers: [
            { title: "Half-price first visit", discount: "50% off", description: "New to Granite & Grip? Your first session is half price, including a short safety induction.", audience: "new_customers", photo: "NY1D4Zni7fc" },
            { title: "Free shoe hire with any session", discount: "Free shoe hire", description: "Climbing shoes and chalk included with any day pass.", days: on.weekdays, photo: "2qK9YbtIrc8" },
        ],
    },
    {
        name: "Lockbox Escape Rooms",
        category: "activities-experiences",
        tagline: "Sixty minutes, one door, no phones.",
        description: "Three escape rooms built in an old print works, for groups of two to six. Most teams get out with seconds to spare.",
        street: "West Street", area: areas.oldMarket, hours: hours.leisure,
        logo: { color: "#141414", accent: "#FF593F" },
        offers: [
            { title: "£5 off per player, Monday to Thursday", discount: "£5 off pp", description: "Book any room Monday to Thursday and save £5 for every player in your team.", days: on.monThu, photo: "j5s1BcYQ_iA" },
        ],
    },
    {
        name: "The Reel Room",
        category: "cinema-theatre",
        tagline: "One screen, forty seats, proper popcorn.",
        description: "A 40-seat independent cinema showing new releases, cult classics and a monthly silent film with live piano.",
        street: "North Street", area: areas.southville, hours: hours.leisure,
        logo: { color: "#7A1F2B", accent: "#F2D16B" },
        offers: [
            { title: "Two tickets and a popcorn for £15", discount: "2 for £15", description: "Two standard tickets plus a sharing popcorn for £15 at any screening.", days: on.sunThu, photo: "L70rE9UChmI" },
            { title: "Student tickets £5 on Wednesdays", discount: "£5 tickets", description: "Show a valid student card for £5 tickets to every Wednesday screening.", days: on.wed, photo: "uNNlbCrrcXk" },
        ],
    },

    // Shopping
    {
        name: "Second Spin Records",
        category: "books-music",
        tagline: "Crates worth digging through.",
        description: "New and second-hand vinyl, with a soft spot for soul, dub and Bristol's own sound. Listening decks at the back.",
        street: "Stokes Croft", area: areas.stokesCroft, hours: hours.shop,
        logo: { color: "#22223B", accent: "#F9C74F" },
        offers: [
            { title: "10% off all new vinyl", discount: "10% off", description: "Take 10% off any new LP or 12\" in the shop.", photo: "fEVaiLwWvlU" },
            { title: "Free tote bag when you spend £30", discount: "Free tote", description: "Spend £30 or more and take home a Second Spin canvas tote.", photo: "tt9aoYxQeBU", maxRedemptions: 60 },
        ],
    },
    {
        name: "Fern & Fig",
        stampCard: { stampsRequired: 6, reward: "A free small houseplant" },
        category: "plants-flowers",
        tagline: "Plants that survive a Bristol flat.",
        description: "A plant shop full of houseplants, terracotta and hanging planters, with free care advice for anything you buy.",
        street: "Picton Street", area: areas.montpelier, hours: hours.shop,
        logo: { color: "#2D6A4F", accent: "#D8F3DC" },
        offers: [
            { title: "15% off houseplants", discount: "15% off", description: "Fifteen percent off every houseplant in store, from pothos to fiddle-leaf figs.", photo: "dDVU6D_6T80" },
            { title: "Free repotting with any pot", discount: "Free repotting", description: "Buy a pot from us and we'll repot your plant into it for free while you wait.", days: on.weekdays, photo: "uncOUgjCm80" },
        ],
    },
    {
        name: "Loop Vintage",
        category: "fashion-vintage",
        tagline: "Everything in here has been somewhere.",
        description: "Hand-picked vintage clothing from the 70s to the 00s, with a repairs rail and new stock every Thursday.",
        street: "Gloucester Road", area: areas.gloucesterRoad, hours: hours.shop,
        logo: { color: "#6D597A", accent: "#FFCDB2" },
        offers: [
            { title: "20% off all denim", discount: "20% off", description: "Jeans, jackets and skirts: everything denim is 20% off.", photo: "q58p3oxqY0Q" },
            { title: "Bring three items, get £10 store credit", discount: "£10 credit", description: "Drop off three clean, wearable clothes and we'll give you £10 to spend in store.", days: on.thuSat, photo: "mwa_nzFpnJw" },
        ],
    },
    {
        name: "The Folded Page",
        category: "books-music",
        tagline: "Books somebody has actually read.",
        description: "An independent bookshop with a strong fiction table, a children's corner and author events once a month.",
        street: "Cotham Hill", area: areas.cotham, hours: hours.shop,
        logo: { color: "#264653", accent: "#E9C46A" },
        offers: [
            { title: "Buy two books, get a third half price", discount: "3rd half price", description: "Pick any three books and the cheapest is half price.", photo: "UbYS5TovKdo" },
            { title: "Free coffee with any book on Saturdays", discount: "Free coffee", description: "Buy any book on a Saturday and we'll make you a coffee to read with.", days: on.sat, photo: "Tnpd6TB6uN0" },
        ],
    },

    // Health & beauty
    {
        name: "Northside Barbers",
        stampCard: { stampsRequired: 6, reward: "A free haircut" },
        category: "hair-barbers",
        tagline: "Walk in, hot towel, out in half an hour.",
        description: "Traditional cuts and skin fades, hot towel shaves and beard trims. Walk-ins welcome, or book online.",
        street: "Gloucester Road", area: areas.bishopston, hours: hours.salon,
        logo: { color: "#1D3557", accent: "#E63946" },
        offers: [
            { title: "£5 off your first cut", discount: "£5 off", description: "First time in the chair? Take £5 off any haircut.", audience: "new_customers", photo: "CMt1rgM5Y0I" },
            { title: "Beard trim for £8 with any haircut", discount: "£8 beard trim", description: "Add a beard shape-up to any haircut for £8.", days: on.tueThu, photo: "1Pmp9uxK8X8" },
        ],
    },
    {
        name: "Still Point Yoga",
        stampCard: { stampsRequired: 10, reward: "A free class" },
        category: "yoga-wellbeing",
        tagline: "Warm floor, no mirrors, no hurry.",
        description: "A light-filled studio running vinyasa, yin and beginners' classes, with mats and props provided.",
        street: "Chandos Road", area: areas.redland, hours: hours.studio,
        logo: { color: "#B5838D", accent: "#FFF4E6" },
        offers: [
            { title: "Your first class free", discount: "Free class", description: "Try any class on the timetable for free. Mats and props provided.", audience: "new_customers", photo: "2G2nlUR9VrU" },
            { title: "£15 off a 10-class pass", discount: "£15 off", description: "Save £15 on a 10-class pass, valid for six months.", photo: "vpVE1Xk1eR4" },
        ],
    },
    {
        name: "Willow Skin Rooms",
        category: "beauty-nails",
        tagline: "An hour where nobody can reach you.",
        description: "Facials, massage and skin treatments in two calm treatment rooms. Every first visit includes a skin consultation.",
        street: "North Street", area: areas.southville, hours: hours.salon,
        logo: { color: "#5E6472", accent: "#FAD2E1" },
        offers: [
            { title: "20% off your first facial", discount: "20% off", description: "Twenty percent off any facial on your first visit, including a skin consultation.", audience: "new_customers", photo: "91dmB8SHiWc" },
            { title: "Free hand treatment with any facial", discount: "Free add-on", description: "Add a 15-minute hand and arm massage to any facial at no extra cost.", days: on.weekdays, photo: "Kq-wYDGo1DU" },
        ],
    },

    // Services
    {
        name: "Spoke & Chain",
        category: "bike-repair",
        tagline: "Most things fixed while you wait.",
        description: "A friendly bike workshop doing services, puncture repairs and wheel builds, usually turned around in two days.",
        street: "St Marks Road", area: areas.easton, hours: hours.workshop,
        logo: { color: "#3A5A40", accent: "#FFB703" },
        offers: [
            { title: "Free bike safety check", discount: "Free check", description: "Brakes, gears, tyres and chain checked for free, with no obligation to book a repair.", days: on.weekdays, photo: "rPG-sZpJHQA" },
            { title: "£10 off a full service", discount: "£10 off", description: "Save £10 on our full service, which covers gears, brakes, bearings and a deep clean.", photo: "3eIcZ0yxm2w" },
        ],
    },
    {
        name: "Suds & Snips",
        category: "pet-care",
        tagline: "One dog at a time, start to finish.",
        description: "A calm, one-dog-at-a-time grooming salon for baths, cuts, nail trims and puppy introductions.",
        street: "Fishponds Road", area: areas.fishponds, hours: hours.salon,
        logo: { color: "#4361EE", accent: "#FFE66D" },
        offers: [
            { title: "15% off your dog's first groom", discount: "15% off", description: "Fifteen percent off any full groom on your dog's first visit.", audience: "new_customers", photo: "LpK2xddrElI" },
        ],
    },

    // Travel & stays
    {
        name: "The Wharf House",
        category: "hotels-bnbs",
        tagline: "Eight rooms over the water.",
        description: "Eight boutique rooms in a converted warehouse on the harbour, a short walk from the city centre and the SS Great Britain.",
        street: "Wapping Road", area: areas.harbourside, hours: hours.stay,
        logo: { color: "#0B3C5D", accent: "#D9B310" },
        offers: [
            { title: "10% off midweek stays", discount: "10% off", description: "Ten percent off any room for stays between Sunday and Thursday night.", days: on.sunThu, from: "17:00", photo: "T5pL6ciEn-I" },
            { title: "Free late checkout", discount: "Free late checkout", description: "Check out at 1pm instead of 11am, at no extra cost.", photo: "NIbUk7ATSuw" },
        ],
    },
    {
        name: "The Lantern Rooms",
        category: "hotels-bnbs",
        tagline: "Five rooms, and the city under the window.",
        description: "A Georgian townhouse guesthouse with five rooms and city views, known for its cooked breakfasts.",
        street: "Kingsdown Parade", area: areas.kingsdown, hours: hours.stay,
        logo: { color: "#9C6644", accent: "#FFE8D6" },
        offers: [
            { title: "Breakfast for two included", discount: "Free breakfast", description: "Book any double room and breakfast for two is included.", photo: "gtEzYq0B7-A" },
        ],
    },
];
