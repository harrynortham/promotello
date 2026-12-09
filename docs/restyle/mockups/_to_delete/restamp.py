"""Bring every small stamp card drawn with the old plain dots in line with mockup 214:
the place's icon in each filled stamp, 'Free' in the last slot, a 2px ring on empty ones."""
import re, sys, glob, os
CUP = '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.5h1.2a2.3 2.3 0 0 1 0 4.6H16M8 3v3M12 3v3"/>'
SCISSORS = '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12"/>'
HEART = '<path d="M12 20s-7-4.4-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5c0 5.1-7 9.5-7 9.5z"/>'
GRID = re.compile(r'<span style="display: grid; grid-template-columns: repeat\((\d+), minmax\(0, 1fr\)\); gap: ([^"]+)">((?:<span style="aspect-ratio: 1; border-radius: 50%; box-sizing: border-box; (?:background: #[0-9A-Fa-f]{6}|border: 1\.5px solid #CFC8B8)"></span>)+)</span>')
DOT = re.compile(r'<span style="aspect-ratio: 1; border-radius: 50%; box-sizing: border-box; (background: (#[0-9A-Fa-f]{6})|border: 1\.5px solid #CFC8B8)"></span>')
def redo(s):
    n = 0
    def grid(m):
        nonlocal n
        before = s[max(0, m.start() - 1600):m.start()]
        icon = SCISSORS if "Sharp Barbers" in before[-1600:] and before.rfind("Sharp Barbers") > before.rfind("Odd Sock") else (HEART if before.rfind("Petal") > max(before.rfind("Odd Sock"), before.rfind("Sharp Barbers")) else CUP)
        boxed = "container-type: inline-size" in before
        dots = DOT.findall(m.group(3)); out = []
        for i, (kind, colour) in enumerate(dots):
            if colour: out.append(f'<span style="aspect-ratio: 1; border-radius: 50%; background: {colour}; display: flex; align-items: center; justify-content: center"><svg aria-hidden="true" style="width: 46%; height: 46%" viewBox="0 0 24 24" fill="none" stroke="#151412" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">{icon}</svg></span>')
            else: out.append(f'<span style="aspect-ratio: 1; border-radius: 50%; box-sizing: border-box; border: 2px solid #CFC8B8; display: flex; align-items: center; justify-content: center; font-size: 3.39cqw; font-weight: 600; color: #6B665E">{"Free" if boxed and i == len(dots) - 1 else ""}</span>')
        n += 1
        return f'<span style="display: grid; grid-template-columns: repeat({m.group(1)}, minmax(0, 1fr)); gap: {m.group(2)}">' + "".join(out) + "</span>"
    s2 = GRID.sub(grid, s)
    s2 = s2.replace("font-size: 5.36cqw; letter-spacing: -0.02em; line-height: 1.05", "font-size: 5.00cqw; letter-spacing: -0.02em; line-height: 1.05")
    return s2, n
if __name__ == "__main__":
    tot = 0
    for f in sorted(glob.glob(sys.argv[1])):
        s = open(f).read(); s2, n = redo(s)
        if s2 != s: open(f, "w").write(s2); tot += 1; print(os.path.basename(f), n)
    print("files changed", tot)
