import { companyDisclosure } from "@/lib/legal";

// Harry's signature, the same one Gmail puts on a letter written by
// hand. Outreach is a person writing to a shop, so the email they get
// from the app should look like the one they would have got from him.
//
// The HTML is the content of marketing/email/signature.html, inlined
// rather than read at run time: a file read from the repo is not
// something a server bundle can be relied on to carry, and this is
// static. The file stays the thing a person edits, and a unit test
// fails if the two drift apart.
// Whose name is on it. The signature prints it in full and the sign-off
// above uses the first name, so they come from here rather than being
// typed twice and drifting.
export const SIGNED_BY = "Harry Northam";

export const SIGNATURE_HTML = `<div
  style="
    font-family: Arial, Helvetica, sans-serif;
    font-size: 14px;
    line-height: 1.35;
    color: #151412;
  "
>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td style="padding-right: 14px; vertical-align: middle">
        <img
          src="https://www.promotello.com/brand/promotello-email-icon-white-120.png"
          width="56"
          height="56"
          alt="Promotello"
          style="width: 56px; height: 56px; display: block; border: 0"
        />
      </td>
      <td style="vertical-align: middle; color: #151412">
        <div style="font-weight: bold">Harry Northam</div>
        <div>Founder, Promotello</div>
        <div>Get the street through your door</div>
      </td>
    </tr>
  </table>
  <div style="padding-top: 10px">
    <a
      href="https://www.promotello.com"
      style="color: #151412; font-weight: bold; text-decoration: none"
      ><span style="color: #151412">promotello.com</span></a
    >
    &middot;
    <a
      href="https://www.instagram.com/promotello/"
      style="color: #151412; font-weight: bold; text-decoration: none"
      ><span style="color: #151412">Instagram @promotello</span></a
    >
  </div>
  <div style="padding-top: 10px; font-size: 11px; color: #151412">
    Promotello Ltd, registered in England and Wales, company number 17546946.
    Registered office: 71-75 Shelton Street, Covent Garden, London, WC2H 9JQ,
    United Kingdom.
  </div>
</div>`;

// The same thing for the plain-text part, which real mail clients still
// show and which no amount of HTML reaches. Images and social icons do
// not survive the trip, so it says the words instead.
export function signatureText() {
    return [
        SIGNED_BY,
        "Founder, Promotello",
        "Get the street through your door",
        "",
        "promotello.com: https://www.promotello.com",
        "Instagram @promotello: https://www.instagram.com/promotello/",
        "",
        companyDisclosure(),
    ].join("\n");
}
