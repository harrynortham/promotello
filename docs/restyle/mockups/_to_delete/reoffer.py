"""Small pictures of a place's page: redraw the solid 'On right now' offer box as the light offer card of mockup 214."""
import re, sys, glob, os
PAT = re.compile(r'<span style="background: (#[0-9A-Fa-f]{6}); border-radius: ([0-9.]+)px; padding: ([0-9.]+)px; display: flex; flex-direction: column; gap: ([0-9.]+)px"><span style="font-size: ([0-9.]+)px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase">On right now</span><span style="([^"]*)">([^<]*)</span><span style="background: #151412; color: #F4F0E6; ([^"]*)">Grab it</span></span>')
def redo(s, page="#F4F0E6"):
    def one(m):
        A, R, P, G, L, HS, HEAD, BS = m.group(1), float(m.group(2)), float(m.group(3)), float(m.group(4)), float(m.group(5)), m.group(6), m.group(7), m.group(8)
        n = lambda v: f"{v:.1f}px"
        notch = lambda side: f'<span style="position: absolute; {side}: -{n(P / 2)}; top: 0; width: {n(P)}; height: {n(P)}; border-radius: 50%; background: {page}"></span>'
        return (f'<span style="border-radius: {n(R)}; overflow: hidden; display: flex; flex-direction: column">'
                f'<span style="background: {A}; padding: {n(P * 0.45)} {n(P)}; display: flex; align-items: center; justify-content: space-between; font-size: {n(L)}; font-weight: 600; letter-spacing: 1px; text-transform: uppercase"><span>Offer</span><span style="background: #151412; color: {A}; padding: {n(L * 0.35)} {n(L * 0.7)}; border-radius: {n(L * 0.5)}">On now</span></span>'
                f'<span style="background: #FBF8F1; padding: {n(P * 0.9)} {n(P)} {n(P * 0.4)}; display: flex"><span style="{HS}">{HEAD}</span></span>'
                f'<span aria-hidden="true" style="position: relative; display: block; background: #FBF8F1; height: {n(P)}">{notch("left")}{notch("right")}<span style="position: absolute; left: {n(P)}; right: {n(P)}; top: 50%; border-top: 1px dashed #151412"></span></span>'
                f'<span style="background: #FBF8F1; padding: {n(P * 0.4)} {n(P)} {n(P)}; display: flex; flex-direction: column"><span style="background: #151412; color: #F4F0E6; {BS}">Grab it</span></span></span>')
    return PAT.subn(one, s)
if __name__ == "__main__":
    tot = 0
    for f in sorted(glob.glob(sys.argv[1])):
        s = open(f).read(); s2, k = redo(s)
        if k: open(f, "w").write(s2); tot += 1; print(os.path.basename(f), k)
    print("files changed", tot)
