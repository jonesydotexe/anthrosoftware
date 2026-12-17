"""Version-guarded dwm 6.5 source extension for the optional native sidebar."""
import re

def apply(source):
    # Reset horizontal work area on every bar update before reserving the panel.
    reserve = """
    m->wx = m->mx;
    m->ww = m->mw;
    if (getenv("DESK_PANEL") && m->num == 0 && m->mw > 320) {
        unsigned long width = 104;
        Atom property = XInternAtom(dpy, "_DESK_PANEL_WIDTH", False);
        m->wx += width;
        m->ww -= width;
        XChangeProperty(dpy, root, property, XA_CARDINAL, 32, PropModeReplace,
                        (unsigned char *)&width, 1);
    }
"""
    action = """
    if (e->xclient.message_type == XInternAtom(dpy, "_DESK_PANEL_ACTION", False)
        && e->xclient.format == 32 && getenv("DESK_PANEL")) {
        switch (e->xclient.data.l[0]) {
        case 1: deskfloat(&(Arg){0}); break;
        case 2: killclient(&(Arg){0}); break;
        case 3: setlayout(&(Arg){.v = &layouts[0]}); break;
        case 4: setlayout(&(Arg){.v = &layouts[1]}); break;
        case 5: setlayout(&(Arg){.v = &layouts[2]}); break;
        }
        return;
    }
"""
    for pattern, snippet in (
        (r"(\nupdatebarpos\(Monitor \*m\)\s*\{)", reserve),
        (r"(\nclientmessage\(XEvent \*e\)\s*\{)", action),
    ):
        source, n = re.subn(pattern, lambda m: m.group(1) + snippet, source)
        if n != 1:
            raise ValueError("dwm 6.5 source anchor not found exactly once")
    return source
