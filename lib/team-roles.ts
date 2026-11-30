// What each role is called where a person reads it, and what it
// really allows. One source, because the invite form and the "who
// can do what" card would otherwise drift apart and only one of them
// would be right.
//
// The names in the database are owner, admin and member and are not
// changed here. These are the words, not the permissions.
//
// Every line below is what the code actually enforces:
//   - add_loyalty_stamp is is_business_member(..., 'member')
//   - every other business-side write is is_business_member(..., 'admin')
//   - the team page, and create_business_invitation,
//     remove_business_member and revoke_business_invitation are
//     is_business_member(..., 'owner')

export type RoleKey = "member" | "admin" | "owner";

export type Role = {
    key: RoleKey;
    // What it is called on screen.
    name: string;
    // The one-line version, for the invite form's options.
    summary: string;
    // The longer version, for "Who can do what".
    can: string;
    // Whether this role can be invited. An owner cannot: the
    // business is handed over instead.
    invitable: boolean;
};

export const roles: Role[] = [
    {
        key: "member",
        name: "Staff",
        summary: "Scan customers and give stamps",
        can: "Scan a customer's voucher and add stamps to their card. Nothing else on the dashboard.",
        invitable: true,
    },
    {
        key: "admin",
        name: "Manager",
        summary: "Also run offers and see customers",
        can: "Everything staff can do, plus offers, the stamp card, your page and the numbers. Not the team, the plan, or closing the business.",
        invitable: true,
    },
    {
        key: "owner",
        name: "Owner",
        summary: "Everything, including the team and the plan",
        can: "Everything, including inviting people, the plan and closing the business. Made by handing the business over, not by invitation.",
        invitable: false,
    },
];

export const invitableRoles = roles.filter((role) => role.invitable);

export function roleNamed(key: string) {
    return roles.find((role) => role.key === key) ?? null;
}

// What to call a role on screen, falling back to the stored word so
// a role added later is never shown as nothing.
export function roleName(key: string) {
    return roleNamed(key)?.name ?? key;
}
