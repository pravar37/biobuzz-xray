# Builds docs/hood_fix_paper/Hood_Fix_Paper.html (A4 pages) from the analysis JSON files.
# Run: python docs/hood_fix_paper/analysis/build_paper.py
# SUPERSEDED: this generator rebuilds the withdrawn hood-fix paper (no Launch Ramp, 70 g ball, +13 deg hood fix,
# new ball guides).  The robot CAD has the printed Launch Ramp (75 deg launch, original hood) and the ball is 25 g:
# see docs/hood_fix_paper/CORRECTION.md.  The generator is disabled so the wrong paper cannot come back by accident.
import json, os
raise SystemExit('SUPERSEDED: see docs/hood_fix_paper/CORRECTION.md (the Launch Ramp, original CAD, 25 g ball)')

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
ROOT = os.path.dirname(HERE)


def load(n):
    return json.load(open(os.path.join(OUT, n), encoding='utf-8'))


geom = load('geom.json'); oldscan = load('oldscan.json'); fine = load('finemap_summary.json')
robust = load('robust.json'); mlm = load('ml_metrics.json'); wins = load('windows.json')
rng = load('range.json'); bounds = load('bounds.json'); chk = load('checks.json'); chkpy = load('checks_py.json')

CSS = """
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; color: #111827; font-size: 9.3pt; line-height: 1.44; background: #fff; }
.page { width: 210mm; height: 297mm; padding: 13mm 15mm 15mm 15mm; position: relative; overflow: hidden; page-break-after: always; background: #fff; }
.page:last-child { page-break-after: auto; }
.foot { position: absolute; left: 15mm; right: 15mm; bottom: 6.5mm; display: flex; justify-content: space-between; font-size: 7.4pt; color: #64748b; border-top: 0.6pt solid #e2e8f0; padding-top: 1.6mm; letter-spacing: 0.02em; }
.kicker { font-size: 8pt; font-weight: 700; letter-spacing: 0.14em; color: #15803d; text-transform: uppercase; }
h1 { font-size: 31pt; line-height: 1.06; letter-spacing: -0.025em; margin: 4mm 0 3mm 0; font-weight: 700; }
.lede { font-size: 12.5pt; line-height: 1.35; color: #334155; margin: 0 0 5mm 0; max-width: 168mm; }
h2 { font-size: 15pt; letter-spacing: -0.015em; margin: 0 0 2.6mm 0; padding-bottom: 1.4mm; border-bottom: 1.4pt solid #111827; }
h2 .no { color: #15803d; margin-right: 1.8mm; }
h3 { font-size: 10.4pt; margin: 3.4mm 0 1.2mm 0; letter-spacing: -0.005em; }
p { margin: 0 0 2.2mm 0; }
.small { font-size: 8.6pt; color: #475569; }
.tiny { font-size: 7.8pt; color: #64748b; }
b, strong { font-weight: 700; }
.g { color: #15803d; } .r { color: #b91c1c; } .a { color: #b45309; } .b { color: #1d4ed8; } .m { color: #475569; }
.cover-top { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 0.8pt solid #e2e8f0; padding-bottom: 2mm; }
.meta { display: grid; grid-template-columns: 1fr 1fr; gap: 1.4mm 6mm; font-size: 8.2pt; color: #475569; background: #f8fafc; border: 0.6pt solid #e2e8f0; border-radius: 2.4mm; padding: 3mm 4mm; margin: 0 0 5mm 0; }
.meta span { color: #111827; font-weight: 600; }
.bl { border: 1pt solid #111827; border-radius: 2.6mm; padding: 4mm 5mm 2.5mm 5mm; margin: 0 0 4.5mm 0; }
.bl h4 { margin: 0 0 2mm 0; font-size: 10.2pt; letter-spacing: 0.02em; text-transform: uppercase; }
.bl ol { margin: 0; padding-left: 5.2mm; }
.bl li { margin-bottom: 2.1mm; }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.6mm; margin: 0 0 5mm 0; }
.kpi { border: 0.6pt solid #e2e8f0; border-radius: 2.4mm; padding: 2.6mm 3mm; background: #f8fafc; }
.kpi .v { font-size: 19pt; font-weight: 700; letter-spacing: -0.02em; line-height: 1.05; }
.kpi .l { font-size: 7.9pt; color: #475569; margin-top: 1mm; line-height: 1.3; }
.toc { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4mm 9mm; font-size: 8.8pt; }
.toc .row { display: flex; justify-content: space-between; border-bottom: 0.5pt dotted #cbd5e1; padding: 0.75mm 0; }
.toc .row span:last-child { color: #64748b; font-variant-numeric: tabular-nums; }
figure.s img { width: 88%; margin: 0 auto; }
figure.s2 img { width: 85%; margin: 0 auto; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm 6mm; }
table { width: 100%; border-collapse: collapse; font-size: 8.5pt; margin: 1.6mm 0 3mm 0; }
th { text-align: left; background: #f1f5f9; border-bottom: 0.8pt solid #94a3b8; padding: 1.3mm 1.6mm; font-size: 7.9pt; letter-spacing: 0.02em; }
td { padding: 1.15mm 1.6mm; border-bottom: 0.5pt solid #e2e8f0; vertical-align: top; }
tr.hl td { background: #f0fdf4; }
td.n, th.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.badge { display: inline-block; font-size: 7.4pt; font-weight: 700; padding: 0.4mm 1.8mm; border-radius: 1.2mm; color: #fff; letter-spacing: 0.02em; }
.bg { background: #15803d; } .br { background: #b91c1c; } .ba { background: #b45309; } .bb { background: #1d4ed8; } .bk { background: #111827; }
figure { margin: 2mm 0 2mm 0; }
figure img { width: 100%; display: block; border: 0.6pt solid #e2e8f0; border-radius: 2mm; }
figcaption { font-size: 8.1pt; color: #475569; margin-top: 1.3mm; line-height: 1.35; }
.box { border: 0.6pt solid #e2e8f0; border-left: 2.4pt solid #15803d; border-radius: 1.6mm; background: #f8fafc; padding: 2.6mm 3.4mm; margin: 1.6mm 0 3mm 0; }
.box.red { border-left-color: #b91c1c; }
.box.amber { border-left-color: #b45309; }
.box.blue { border-left-color: #1d4ed8; }
.box p:last-child { margin-bottom: 0; }
ul, ol { margin: 0 0 2.4mm 0; padding-left: 5mm; }
li { margin-bottom: 1.1mm; }
.eq { font-family: Consolas, 'Courier New', monospace; background: #f1f5f9; padding: 0.2mm 1.2mm; border-radius: 0.8mm; font-size: 8.6pt; }
.steps { display: grid; grid-template-columns: 1fr 1fr; gap: 1.8mm 4.5mm; }
.step { border: 0.6pt solid #e2e8f0; border-radius: 2mm; padding: 1.8mm 2.8mm; background: #fff; }
.step b.t { display: block; font-size: 9.2pt; margin-bottom: 0.8mm; }
.step p { margin: 0; font-size: 8.3pt; line-height: 1.38; }
.step .n { display: inline-block; width: 5.2mm; height: 5.2mm; line-height: 5.2mm; text-align: center; border-radius: 50%; background: #111827; color: #fff; font-weight: 700; font-size: 8pt; margin-right: 1.6mm; }
"""


def page(inner, num, sec=''):
    return ('<section class="page">' + inner +
            '<div class="foot"><span>Why the BIOBUZZ hood fix is necessary &middot; December 30, 2026 &middot; ' + sec +
            '</span><span>' + str(num) + ' / 10</span></div></section>')


def figure(name, num, cap, cls=''):
    return ('<figure' + (' class="' + cls + '"' if cls else '') + '><img src="figures/' + name + '" alt="Figure ' + str(num) + '">'
            '<figcaption><b>Figure ' + str(num) + '.</b> ' + cap + '</figcaption></figure>')


F = lambda x, d=1: ('{:.' + str(d) + 'f}').format(x)
I = lambda x: ('{:,.0f}').format(x)

# ------------------------------------------------------------------ PAGE 1
p1 = """
<div class="cover-top"><div class="kicker">Engineering note &middot; FTC BIOBUZZ &middot; hood fix</div><div class="small">December 30, 2026</div></div>
<h1>Why the BIOBUZZ hood fix is necessary</h1>
<p class="lede">Physics, Monte Carlo and machine-learning evidence for the +13&deg; hood change (launch 43.3&deg; &rarr; 56.3&deg;), with what to reprint and how to build it.</p>
<div class="meta">
<div><span>Scope</span> &nbsp;hood launch angle, ball guides and Hood Lock of the FTC BIOBUZZ robot</div>
<div><span>CAD</span> &nbsp;<code>master2.step</code> (fixed) against <code>Master Assembly (1).before-hood-fix.step</code></div>
<div><span>Model</span> &nbsp;<code>biobuzz-xray/src/model.js</code>, the app physics model (all 152 app tests pass)</div>
<div><span>Evidence</span> &nbsp;scripts, data and logs in <code>docs/hood_fix_paper/analysis/</code></div>
</div>
<div class="bl">
<h4>Bottom line</h4>
<ol>
<li><b class="r">The old hood cannot score.</b> At launch angle 43.3&deg; no flywheel speed from 0 to 6,000 rpm scores from any allowed robot distance (checked on a 0.5 in grid from 7.39 to 44.39 in; the allowed limit is 44.47 in), in either HIVE state: <b>0 of 90,150 checked shots</b>. The best old-hood shot misses the lower rim of the CELL opening by <b>1.82 in</b> (robot at the wall, HIVE tipped, 6,000 rpm).</li>
<li><b>The cause is geometry, not speed.</b> The ball leaves too flat and hits the HIVE body below the CELL. From the closest allowed robot position a straight line alone into the state-0 opening needs at least <b>46.17&deg;</b> from the old release point; the full flight simulation puts the limit at <b>49.5&deg;</b> (state 0) and <b>44.25&deg;</b> (state 1), both above 43.3&deg;.</li>
<li><b class="g">The fixed hood scores over a wide range.</b> At 56.3&deg; the robot scores from <b>7.4&ndash;16.4 in</b> (state 0) and <b>7.4&ndash;19.4 in</b> (state 1). At 12 in, <b>539 of 6,001</b> rpm values score (3,582&ndash;4,120 rpm; sweet spot 3,851 rpm with 2.7 in rim clearance).</li>
<li><b>Only two prints change.</b> The launch lip is the end of the ball-guide rail, so the fix is 13&deg; of new rail: <b>reprint the Left and Right Ball Guides only</b>. The existing hood prints are turned +13&deg; on the shaft. The Hood Lock is reused after a fit check.</li>
<li><b>Three independent methods agree.</b> An independent Python integrator matches the app to 0.0052 mm. A machine-learning surrogate trained on 30,000 simulated shots (it sees only angle, distance, rpm and HIVE state) finds the same limits (50.0&deg; / 45.0&deg;). In 600 random parameter draws the old hood scores in 0.8% of draws; the fixed hood has a scoring window in 100% of draws from 7.4 to 15 in.</li>
</ol>
</div>
<div class="kpis">
<div class="kpi"><div class="v r">0 / 90,150</div><div class="l">old-hood shots that score (y step 0.5 in, rpm step 10, both states)</div></div>
<div class="kpi"><div class="v">49.5&deg;</div><div class="l">lowest scoring launch angle, state 0, robot at the wall (state 1: 44.25&deg;)</div></div>
<div class="kpi"><div class="v g">539</div><div class="l">rpm values that score at 12 in (of 6,001 checked, 56.3&deg; hood)</div></div>
<div class="kpi"><div class="v b">100%</div><div class="l">of 600 random draws have a scoring window at 12 in (old hood: 0%)</div></div>
</div>
<div class="toc">
<div><div class="row"><span>1. What the fix changes</span><span>2</span></div><div class="row"><span>2. The physics model</span><span>3</span></div><div class="row"><span>3. Why the old hood fails</span><span>3</span></div><div class="row"><span>4. Score map and exhaustive search</span><span>4</span></div><div class="row"><span>5. Fixed hood: windows, sweet shot</span><span>5</span></div><div class="row"><span>11. Set the speed and test with the app</span><span>10</span></div></div>
<div><div class="row"><span>6. Robustness: 600 random parameter draws</span><span>6</span></div><div class="row"><span>7. Independent checks and limits</span><span>6</span></div><div class="row"><span>8. Machine-learning check</span><span>7</span></div><div class="row"><span>9. What to reprint and what to reuse</span><span>8</span></div><div class="row"><span>10. Build guide</span><span>9</span></div><div class="row"><span>12. Test log and files</span><span>10</span></div></div>
</div>
"""

# ------------------------------------------------------------------ PAGE 2
p2 = """
<h2><span class="no">1</span>What the fix changes</h2>
<p>The launcher holds the POLLEN ball between the flywheel drum and the hood. Two ball guides, one on each side of the ball, carry the rails that lead the ball around the drum. The hood cover sits just outside the rails and turns with them about the flywheel shaft. <b>The ball leaves the launcher at the end of the rails</b>, so the rail-end angle sets the launch direction: <span class="eq">launch angle = rail-end angle + 90&deg;</span>.</p>
<p>In the old CAD the rails ended at &minus;46.7&deg; and the ball left at <b>43.3&deg;</b>. The hood fix turns the whole hood group <b>+13&deg;</b> about the shaft (F 2.205 in, z 12.691 in) and re-sweeps the ball-guide rails to the new hood lip at &minus;33.7&deg;, which gives a launch angle of <b>56.3&deg;</b>. The old rail tip was cut at &minus;60&deg; and the rail swept through 26.3&deg;; the rail is now 13&deg; (<b>21.9 mm</b>) longer. The exit point moves forward by 0.362 in and up by 0.429 in.</p>
<table>
<tr><th>Geometry (side view, robot frame)</th><th class="n">Old hood</th><th class="n">Fixed hood</th><th>Note</th></tr>
<tr><td>Hood turn about shaft, rail-end angle</td><td class="n">&minus;46.7&deg;</td><td class="n">&minus;33.7&deg;</td><td>+13&deg; about (F 2.205, z 12.691) in</td></tr>
<tr class="hl"><td><b>Launch angle</b> (= rail end + 90&deg;)</td><td class="n"><b>43.3&deg;</b></td><td class="n"><b>56.3&deg;</b></td><td>set by the rail end, not by rpm</td></tr>
<tr><td>Release point (F, z), robot frame</td><td class="n">3.905, 10.887 in</td><td class="n">4.267, 11.316 in</td><td>moves +0.362 in forward, +0.429 in up</td></tr>
<tr><td>Rail span and radius</td><td class="n">&minus;90&deg; &hellip; &minus;46.7&deg;</td><td class="n">&minus;90&deg; &hellip; &minus;33.7&deg;</td><td>r 3.801&ndash;4.173 in, ball centre r 2.479 in</td></tr>
<tr><td>New rail length beyond the old lip</td><td class="n">&mdash;</td><td class="n">13&deg; = 21.9 mm</td><td>21.5 mm along the hood arc (r 3.736 in)</td></tr>
<tr><td>Ball-guide solid, per side</td><td class="n">13&deg; shorter rail</td><td class="n">10,573 mm&sup3;</td><td>10.6 cm&sup3;, same hook end and mounting holes</td></tr>
<tr><td>Hood Lock fit</td><td class="n">0.45 mm clear</td><td class="n">0.47 mm&sup3; touch</td><td>one rack tooth; fit check in the build guide</td></tr>
</table>
""" + figure('fig1_geometry.png', 1,
             'The fix in the launcher (side view, x = 0). (a) Old and new rail ends and the tangent launch directions. The rail is the launch lip. (b) Detail of the rail end: the old tip from &minus;60&deg; to &minus;46.7&deg; was cut, the rail re-swept to &minus;33.7&deg; (+13&deg; = 21.9 mm), and the ball still leaves with a 1.65 mm gap to the hood lip, as before.') + """
<p class="small">Reading the drawing: the ball rolls from the entry point (straight below the shaft) around the drum between the rails. While it is on the rails the rail forces it on a circle of radius 2.479 in about the shaft. When the rails end, the ball follows the tangent: at &minus;46.7&deg; the tangent points 43.3&deg; above horizontal, at &minus;33.7&deg; it points 56.3&deg; above horizontal.</p>
"""

# ------------------------------------------------------------------ PAGE 3
p3 = """
<h2><span class="no">2</span>The physics model</h2>
<p>All numbers in this paper come from the simulation code of the <code>biobuzz-xray</code> app (<code>src/model.js</code>, <code>src/data.js</code>), which was not changed for this paper. The paper only reads the model and post-processes its output.</p>
<ul>
<li><b>Ball:</b> POLLEN, 2.80 in diameter, 0.070 kg. Drag coefficient C<sub>d</sub> = 0.50; lift from spin C<sub>l</sub> = 1.0 &times; spin factor, capped at 0.33; backspin at release &minus;0.67 of the no-slip value; air density 1.225 kg/m&sup3;.</li>
<li><b>Launcher:</b> drum radius 1.30 in, contact grip 0.60, so launch speed = 0.60 &times; drum rim speed. Flywheel 0&ndash;6,000 rpm gives at most about 490 in/s (12.4 m/s) with a clean grip. The ball rolls on the rails over 56.3&deg; of arc (3.92 in at the rail mid radius) before release.</li>
<li><b>Flight:</b> two-dimensional side view (y = distance from the audience wall, z = height), RK4 integration with a 1 ms step. After a score, the ball bounces inside the CELL and comes to rest in the pocket.</li>
<li><b>Target:</b> the CELL mouth is a pentagon 20 in wide and 14 in tall (7.61 in shoulder), tilted with the HIVE. A shot <b>scores</b> when the whole swept ball disk stays inside the mouth while the ball crosses the mouth plane. The reported <b>margin</b> is the signed clearance in inches: 0 or more = score, below 0 = the ball overlaps the rim or misses the opening.</li>
</ul>
<h2 style="margin-top:3mm"><span class="no">3</span>Why the old hood fails</h2>
<h3>3.1 The geometric bound: 43.3&deg; is too flat for the opening</h3>
<p>Ignore drag for a moment. From a given release point there is a minimum launch angle that can reach a target at all: the straight line to it. The easiest passable point of the state-0 opening (audience-side CELL up) is the ball centre just inside the flat edge A, one ball radius from it: (y, z) = (53.41, 54.75) in. From the robot at the wall (centre 7.39 in from it) the old release point is (11.29, 10.89) in, and the line to that point rises at <b>46.17&deg;</b>. The new release point needs 46.14&deg;. <b>43.3&deg; is 2.9&deg; below the bound</b>, so in state 0 no speed can work from any distance; farther back the angle only falls.</p>
<div class="box red"><p><b>Vacuum check (closed form, no drag, no spin).</b> Minimum speed to send the ball centre through that point from the closest allowed robot position: at 43.3&deg; and 46.0&deg; <b>no speed exists</b> (the target is above the launch line); at 50.0&deg; 359 in/s (9.1 m/s) in vacuum, and with drag the full model opens a window at 49.5&deg; only near 6,000 rpm; at 56.3&deg; 239 in/s (6.1 m/s) in vacuum, and the full model scores over a wide window inside 0&ndash;6,000 rpm.</p></div>
<p>For the tipped HIVE (state 1) the mouth is flipped, so its lowest passable ball centre is the far edge of the opening, (y, z) = (47.29, 42.45) in: the straight line to it rises at 41.25&deg; (new: 41.14&deg;), the high corner at 45.34&deg; (45.30&deg;). So in state 1 a straight line alone does not exclude 43.3&deg;: drag and topspin bend the real path down, and the full-flight limit is 44.25&deg; &mdash; still 1.0&deg; above 43.3&deg; (section 4).</p>
""" + figure('fig2_trajectories.png', 2,
             'Old hood against fixed hood at robot centre 12 in from the audience wall, HIVE state 0, side view. (a) Old hood: 51 shots, 1,000&ndash;6,000 rpm; every one passes under the CELL opening. The fastest shot (red) peaks at z = 48.5 in, crosses the mouth plane 19.6 in below the flat edge, hits the HIVE body at ball centre (y, z) = (60.2, 47.3) in (t = 0.134 s) and lands at y 75.0 in. (b) Fixed hood: the green band 3,582&ndash;4,120 rpm passes into the CELL and rests in the pocket at (s, t) = (10.82, 1.40) in; red lines below the window clip the CELL lip, above it the roof ridge. Lines are cut at the top of the plot. Raw data: <code>out/traj.json</code>.', 's2') + """
"""

# ------------------------------------------------------------------ PAGE 4
min0 = fine['0']['minA']; min1 = fine['1']['minA']
p4 = """
<h2><span class="no">4</span>The full score map and the exhaustive old-hood search</h2>
<p>With drag and spin the real minimum scoring angle is higher than the straight-line bound. A fine scan (0.25&deg; angle steps, 0.25 in distance steps, 1 rpm steps near the best speed, both states) gives the lowest launch angle that scores at all:</p>
<table>
<tr><th>HIVE state</th><th class="n">Lowest scoring angle</th><th>Where it occurs</th><th class="n">Highest angle with no score</th><th class="n">Straight-line bound (3.1)</th></tr>
<tr><td>0 &mdash; audience-side CELL up (start)</td><td class="n"><b>49.50&deg;</b></td><td>robot at the wall, y = 7.39 in, window 5,998&ndash;6,000 rpm</td><td class="n">51.0&deg;</td><td class="n">46.17&deg; (high corner)</td></tr>
<tr><td>1 &mdash; HIVE tipped 180&deg;</td><td class="n"><b>44.25&deg;</b></td><td>robot at the wall, y = 7.39 in, window 5,875&ndash;5,915 rpm</td><td class="n">45.85&deg;</td><td class="n">41.25&deg; (low) &middot; 45.34&deg; (high)</td></tr>
</table>
<p>Both limits lie above 43.3&deg;, so a 0.5&deg; &times; 0.5 in score map (Figure 3) has <b>no green cell on the 43.3&deg; line</b> and a green area that starts at 49.5&deg; (state 0) or 44.5&deg; (state 1) on the grid. At 56.3&deg; the green area covers robot distances 7.39&ndash;16.39 in (state 0) and 7.39&ndash;19.39 in (state 1) on a 0.25 in grid; the old 43.3&deg; hood has 0 scoring distances on the same grid.</p>
<h3>The exhaustive search: 90,150 old-hood shots, 0 scores</h3>
<p>To rule out a lucky speed or distance, the old hood was searched without any grid limit on the score map: robot distance 7.39&ndash;44.39 in in 0.5 in steps, flywheel 0&ndash;6,000 rpm in 10 rpm steps, both HIVE states. Result: <b>0 scores out of 90,150 shots</b>. 46,736 of those shots cross the mouth plane, all of them outside the opening:</p>
<ul>
<li><b>Best old-hood shot: margin &minus;1.82 in</b> &mdash; robot at the wall (y = 7.39 in), HIVE tipped (state 1), 6,000 rpm, zone &ldquo;low rim&rdquo;. The swept ball disk overruns the lower rim by 1.82 in. The ball then falls on the HIVE body at (y, z) = (46.6, 41.0) in.</li>
<li><b>State 0 best: margin &minus;15.63 in</b> &mdash; robot at the wall, 6,000 rpm. The ball centre crosses the mouth plane 12.5 in below the flat edge. At 12 in the best is &minus;23.1 in with the ball crossing 19.6 in below the flat edge (Figure 2a).</li>
<li>A 1 rpm brute-force check over y = 7.39&ndash;12 in and rpm 3,000&ndash;6,000 confirms it: state 0 best &minus;15.630 in, state 1 best &minus;1.81698 in, 0 scores. The fixed hood at 12 in, state 0, scores for <b>539 consecutive integer rpm values from 3,582 to 4,120</b> (same 1 rpm check).</li>
</ul>
""" + figure('fig3_scoremap.png', 3,
             'Score map of the launcher: launch angle against robot distance, one cell = 0.5&deg; &times; 0.5 in, green = at least one flywheel speed 0&ndash;6,000 rpm scores (darker = wider rpm window). The red dashed line is the old 43.3&deg; hood and crosses no green cell. The solid green line is the fixed 56.3&deg; hood; the white circles mark the lowest scoring cell (49.50&deg; / 44.25&deg; at the wall). The dark dotted line is the machine-learning limit from section 8.') + """
<p class="tiny">Data: <code>out/map.json</code> (9,150 cells), <code>out/finemap_summary.json</code>, <code>out/oldscan.json</code>, <code>out/checks.json</code>.</p>
"""

# ------------------------------------------------------------------ PAGE 5
wins_by = {}
for r in wins:
    wins_by[(r['state'], r['y'])] = r
rows_html = ''
for y in (7.39, 8, 10, 12, 14, 15, 16, 17, 18):
    a = wins_by.get((0, y)); b = wins_by.get((1, y))
    def cell(r):
        if not r or not r['windows']:
            return '<td class="n m">&mdash;</td><td class="n m">&mdash;</td><td class="n m">&mdash;</td>'
        w = r['sweet']
        return ('<td class="n">' + I(w['lo']) + '&ndash;' + I(w['hi']) + '</td><td class="n"><b>' + I(w['mid']) + '</b></td><td class="n">' + F(w['margin'], 2) + '</td>')
    hl = ' class="hl"' if y in (10, 12, 15) else ''
    rows_html += '<tr' + hl + '><td><b>' + ('%.2f' % y).rstrip('0').rstrip('.') + ' in</b></td>' + cell(a) + cell(b) + '</tr>'
p5 = """
<h2><span class="no">5</span>The fixed hood: scoring windows and the sweet shot</h2>
<p>With the fixed hood (56.3&deg;) every tested robot distance from the wall to 16 in has a scoring window in state 0, and to 18 in in state 1. The table lists the rpm window, the sweet spot (window midpoint, the rpm with the best rim clearance) and that clearance in inches, both states. The solver checks rpm in 10 rpm steps from 0 to 6,000.</p>
<table>
<tr><th rowspan="2">Robot distance from wall</th><th colspan="3" style="text-align:center">State 0 &mdash; audience-side CELL up</th><th colspan="3" style="text-align:center">State 1 &mdash; HIVE tipped</th></tr>
<tr><th class="n">rpm window</th><th class="n">sweet spot</th><th class="n">clearance (in)</th><th class="n">rpm window</th><th class="n">sweet spot</th><th class="n">clearance (in)</th></tr>
""" + rows_html + """
<tr><td>20 in and more</td><td class="n m" colspan="3">no scoring rpm</td><td class="n m" colspan="3">no scoring rpm</td></tr>
</table>
<p><b>Scoring distance range:</b> 7.39&ndash;16.39 in (state 0, 37 grid points at 0.25 in step; state 1: 7.39&ndash;19.39 in, 49 grid points). The sweet-spot rpm rises with distance from 2,594 to 3,905 rpm in state 1 and from 3,317 to 5,451 rpm in state 0; the rim clearance falls as the robot moves back, so shoot from 10&ndash;15 in when the field allows it.</p>
<table>
<tr><th>Sweet shot (state 0)</th><th class="n">7.39 in</th><th class="n">10 in</th><th class="n">12 in</th><th class="n">15 in</th><th class="n">16 in</th></tr>
<tr><td>Sweet-spot flywheel speed (rpm)</td><td class="n">3,317</td><td class="n">3,554</td><td class="n"><b>3,851</b></td><td class="n">4,791</td><td class="n">5,451</td></tr>
<tr><td>Rim clearance in the mouth (in)</td><td class="n">3.98</td><td class="n">3.33</td><td class="n"><b>2.79</b></td><td class="n">1.34</td><td class="n">0.61</td></tr>
<tr><td>Speed crossing the mouth plane (in/s)</td><td class="n">182</td><td class="n">208</td><td class="n"><b>239</b></td><td class="n">330</td><td class="n">389</td></tr>
<tr><td>Speed (m/s)</td><td class="n">4.6</td><td class="n">5.3</td><td class="n"><b>6.1</b></td><td class="n">8.4</td><td class="n">9.9</td></tr>
</table>
<div class="box"><p><b>The 12 in sweet shot in detail</b> (3,851 rpm, state 0): the ball leaves at 56.3&deg; and 7.99 m/s, crosses the mouth plane at (y, z) = (55.85, 59.68) in just 0.13 in before the top of its arc (apex z = 59.81 in at 0.228 s), and enters the CELL through the open top-right face. It comes to rest in the pocket at (s, t) = (10.82, 1.40) in. That is a true score (+2 points), not a rim bounce. Below the window the ball clips the lip: 3,550 rpm gives a clearance of &minus;0.34 in. Above it, the ball clips the roof ridge: 4,150 rpm gives &minus;0.32 in, and at 4,500 rpm the clip is &minus;3.8 in and the ball bounces back off the ridge.</p></div>
<p class="tiny">Data: <code>out/windows.json</code>, <code>out/traj.json</code>, <code>out/range.json</code>.</p>
"""

# ------------------------------------------------------------------ PAGE 6
p6 = """
<h2><span class="no">6</span>Robustness: 600 random parameter draws</h2>
<p>A perfect CAD print still meets real balls, real grip and real air. To test that the result is not a knife-edge tuning, 600 parameter sets were drawn (Gaussian, both HIVE states, robot distances 7.39, 10, 12, 15, 18 in, rpm 1,000&ndash;6,000 in 15 rpm steps; old hood also at 20 in and from 200 rpm):</p>
<table>
<tr><th>Parameter</th><th class="n">Nominal</th><th class="n">Draw spread (Gaussian &sigma;)</th><th>Parameter</th><th class="n">Nominal</th><th class="n">Draw spread (Gaussian &sigma;)</th></tr>
<tr><td>Grip (launch speed)</td><td class="n">0.60</td><td class="n">&plusmn;0.04 (0.45&ndash;0.78)</td><td>Drag coefficient C<sub>d</sub></td><td class="n">0.50</td><td class="n">&plusmn;0.06</td></tr>
<tr><td>Backspin at release</td><td class="n">&minus;0.67</td><td class="n">&plusmn;0.07</td><td>Lift constant C<sub>l</sub>K</td><td class="n">1.0</td><td class="n">&plusmn;0.10</td></tr>
<tr><td>Ball mass</td><td class="n">0.070 kg</td><td class="n">&plusmn;0.008 kg</td><td>Hood angle (build tolerance)</td><td class="n">43.3&deg; / 56.3&deg;</td><td class="n">&plusmn;0.30&deg;</td></tr>
<tr><td>Ball diameter</td><td class="n">2.80 in</td><td class="n">&plusmn;0.03 in</td><td colspan="3"></td></tr>
</table>
<div class="box red" style="margin-top:0"><p><b>Old hood 43.3&deg;:</b> <b class="r">5 of 600 draws</b> (0.8%) have a scoring window anywhere; 0 of 600 at 10, 12 and 20 in. All 5 need a hood that is really 43.8&ndash;44.1&deg; (a +0.5 to +0.8&deg; build error), a grip above nominal (0.64&ndash;0.72) and the robot at the wall (state 1, 5,690&ndash;5,945 rpm); even then the rim clearance is at most 1.0 mm. <b>Fixed hood 56.3&deg;:</b> <b class="g">100%</b> of draws have a window at 7.4, 10, 12 and 15 in (1,200 of 1,200 checks per distance) and <b class="g">50%</b> at 18 in (state 1 only). A fixed 4,000 rpm scores in only 60% of draws at 12 in: set the rpm from the solver or the window table, not from one fixed number.</p></div>
""" + figure('fig4_robustness.png', 4,
             'Monte Carlo robustness, 600 draws. (a) Share of draws that have a scoring window at each distance. The old hood only produces five freak hits at the wall in the tipped state (red bar at 7.39 in, 0.4% = 5 of 1,200 checks); the fixed hood works in every draw from 7.4 to 15 in and in half of the draws at 18 in. (b) RPM window at 12 in, state 0: the CAD window 3,582&ndash;4,120 rpm and the median window of the 600 draws, 3,610&ndash;4,135 rpm, almost coincide.', 's2') + """
<h2 style="margin-top:2mm"><span class="no">7</span>Independent checks and limits</h2>
<div class="two">
<div>
<h3 style="margin-top:0">Checks that passed</h3>
<ul class="small">
<li><b>Second integrator:</b> independent RK4 in Python (no app code) re-flies the 12 in sweet shot; largest difference to the app trace over 24 points: <b>0.0052 mm</b> (0.0002 in).</li>
<li><b>Vacuum closed form:</b> drag-free formula against the model with drag off: max error 0.0002 in over 20 points.</li>
<li><b>Fast solver against full flight:</b> the solver (3 ms steps) and the full flight (1 ms steps) agree on 300 of 300 random shots (14 scores).</li>
<li><b>App tests:</b> <code>node test/model.test.js</code> gives 152 passed, 0 failed. All scripts, JSON and logs are in <code>docs/hood_fix_paper/analysis/</code>.</li>
</ul>
</div>
<div>
<h3 style="margin-top:0">What this paper does not prove</h3>
<ul class="small">
<li>All results come from the app's physics model, not from a robot on the field. The model is 2-D: lateral ball motion and rail friction are not simulated.</li>
<li>The grip 0.60 and backspin &minus;0.67 are nominal; the Monte Carlo covers their spread, not a wet or worn ball.</li>
<li>The battery is assumed to hold the set rpm; rpm is what the window is sensitive to, so use the solver number and check it on the field.</li>
<li>The Hood Lock against the turned rack gear has 0.47 mm&sup3; of touch (was 0.45 mm clear); check it by hand on the built robot. Robot distance limits 7.39&ndash;44.47 in come from the app data file.</li>
</ul>
</div>
</div>
"""

# ------------------------------------------------------------------ PAGE 7
m = mlm['mlp']; lr = mlm['logreg']; bl = mlm['baseline']
p7 = """
<h2><span class="no">8</span>Machine-learning check</h2>
<p>As an independent test of the boundary, a small neural network was trained on simulated shots and asked one question: <b>from the four settings a team chooses &mdash; hood angle, robot distance, flywheel rpm and HIVE state &mdash; can it learn which shots score?</b> The model was not given the mouth geometry, the release point or any physics equation. If the old 43.3&deg; hood were a &ldquo;tuning problem&rdquo;, the model would find scoring shots at 43.3&deg;; if the geometry bound is right, it must say no.</p>
<div class="two">
<div>
<h3>How it was trained</h3>
<ul>
<li><b>Data:</b> 30,000 simulated shots from the app model. Angle 40&ndash;70&deg; (uniform), robot distance 7.39&ndash;44.47 in (uniform), HIVE state 50/50, rpm 1,500&ndash;6,000 (75%) or 0&ndash;6,000 (25%). 2.23% of the shots score.</li>
<li><b>Inputs:</b> only angle, distance, rpm and state (with squares and pairwise products, 12 numbers). Crossing speed is <i>not</i> an input: it exists only for shots that cross the mouth plane, so it would leak the answer.</li>
<li><b>Models:</b> logistic regression (baseline) and a one-hidden-layer MLP (28 tanh units, Adam, 90 epochs, mini-batch 256), written in numpy only. 80/20 split (24,000 train, 6,000 test; seed 20261230).</li>
<li><b>Output:</b> P(score). Score when P &ge; 0.5.</li>
</ul>
</div>
<div>
<h3>Test results (6,000 held-out shots, 139 scores)</h3>
<table>
<tr><th>Model</th><th class="n">Accuracy</th><th class="n">Precision</th><th class="n">Recall</th><th class="n">F1</th><th class="n">AUC</th></tr>
<tr><td>Always &ldquo;no score&rdquo;</td><td class="n">97.7%</td><td class="n">&mdash;</td><td class="n">0</td><td class="n">0</td><td class="n">0.514</td></tr>
<tr><td>Logistic regression</td><td class="n">97.7%</td><td class="n">0</td><td class="n">0</td><td class="n">0</td><td class="n">0.913</td></tr>
<tr class="hl"><td><b>MLP, 28 hidden units</b></td><td class="n"><b>99.2%</b></td><td class="n"><b>0.83</b></td><td class="n"><b>0.84</b></td><td class="n"><b>0.84</b></td><td class="n"><b>0.998</b></td></tr>
</table>
<p class="small">The plain logistic regression ranks shots well (AUC 0.91) but never crosses its 0.5 threshold, because scores are only 2.2% of the data. The MLP finds 117 of 139 scores with 24 false alarms.</p>
</div>
</div>
""" + figure('fig5_ml.png', 5,
             'Machine-learning check. (a) Highest score probability the MLP predicts over distance and rpm, for each angle: the state-0 curve (blue) leaves zero at 50.0&deg; and the state-1 curve (amber) at 45.0&deg; on the 0.5&deg; grid &mdash; the same limits as the physics (49.50&deg; and 44.25&deg;). At 43.3&deg; the best probability anywhere in the domain is 0.0001 (state 0) and 0.006 (state 1); at 56.3&deg; it is 0.76 and 0.96. (b) What the model uses: permuting robot distance, angle, rpm or state lowers the AUC by 0.37, 0.24, 0.18 and 0.07.') + """
<div class="box"><p><b>What the model learned.</b> The angle where P(score) first reaches 0.5 is 50.0&deg; for state 0 (the last angle below is 49.5&deg;) and 45.0&deg; for state 1 (last below 44.5&deg;). The physics limits are 49.50&deg; and 44.25&deg;, i.e. inside the 0.5&deg; ML grid. Best predicted P(score) at the old 43.3&deg; hood, over every distance and rpm: 0.0001 (state 0) and 0.006 (state 1). With the fixed hood: 0.76 (state 0) and 0.96 (state 1). The surrogate was not told the geometry, yet it rejects the old hood and accepts the fixed one, and it ranks angle and distance as the two dominant inputs.</p></div>
<p class="tiny">Data and code: <code>out/ml.csv</code> (30,000 rows), <code>ml.py</code>, <code>out/ml_metrics.json</code>, <code>ml.log</code>.</p>
"""

# ------------------------------------------------------------------ PAGE 8
p8 = """
<h2><span class="no">9</span>What to reprint and what to reuse</h2>
<p>The fix moves the hood lip by 21.5 mm along its arc and turns the whole hood group 13&deg;. Only the ball guides carry the launch lip, so <b>only the ball guides change shape</b>. The four hood prints and the Hood Lock are the same parts as before; they are refitted at the new angle.</p>
<table>
<tr><th>Part</th><th class="n">Qty</th><th>Position across the robot (x, mm)</th><th>Action</th><th>Why / what to do</th></tr>
<tr class="hl"><td><b>Left Ball Guide</b></td><td class="n">1</td><td class="n">+11.7 &hellip; +26.0</td><td><span class="badge bg">REPRINT</span></td><td>new shape from <code>master2.step</code>; rail 13&deg; longer; 10,573 mm&sup3;</td></tr>
<tr class="hl"><td><b>Right Ball Guide</b></td><td class="n">1</td><td class="n">&minus;26.0 &hellip; &minus;11.7</td><td><span class="badge bg">REPRINT</span></td><td>mirror of the left guide; same hook end and mounting holes</td></tr>
<tr><td>Left Hood Plate</td><td class="n">1</td><td class="n">+42.0 &hellip; +45.2</td><td><span class="badge bb">REUSE</span></td><td>same print; turns +13&deg; with the hood group</td></tr>
<tr><td>Right Hood Plate</td><td class="n">1</td><td class="n">&minus;45.2 &hellip; &minus;42.0</td><td><span class="badge bb">REUSE</span></td><td>same print; turns +13&deg; with the hood group</td></tr>
<tr><td>Hood Rack Gear</td><td class="n">1</td><td class="n">+25.5 &hellip; +42.5</td><td><span class="badge bb">REUSE</span></td><td>same print; turns +13&deg; with the hood group (its teeth drive the Hood Lock)</td></tr>
<tr><td>Right Hood Part</td><td class="n">1</td><td class="n">&minus;42.7 &hellip; &minus;25.4</td><td><span class="badge bb">REUSE</span></td><td>same print; turns with the hood group</td></tr>
<tr><td>Hood Lock (print)</td><td class="n">1</td><td class="n">+36.0 &hellip; +54.2</td><td><span class="badge ba">REUSE, CHECK</span></td><td>0.45 mm clear before; now touches one rack tooth by 0.47 mm&sup3;. Turn the hood by hand; sand the lock face if it binds.</td></tr>
</table>
""" + figure('fig6_parts.png', 6,
             'What to reprint and what to reuse. (a) Side view of the launcher: the green ball guides (1) carry the rails that end at the hood lip; the blue hood group (2: hood plates, rack gear, right hood part) turns +13&deg;; the amber Hood Lock (3) sits on the +x side near the rack teeth. (b) The new ball guide (one side; the other is its mirror): the hook end is unchanged, the rail is unchanged from &minus;90&deg; to &minus;60&deg;, the red zone (&minus;60&deg; to &minus;46.7&deg;) was swept again and the green zone up to &minus;33.7&deg; is new. (c) Where the parts sit across the 71.1 mm wide POLLEN ball.', 's2') + """
<p><b>Why the guides must be reprinted (and the hood parts must not).</b> The launch angle is not set by the hood cover and not by the flywheel speed: it is set by where the rails stop. The hood fix keeps the lip 1.65 mm (0.065 in) outside the rail end, so when the hood lip moves +13&deg; the rails must move with it. Otherwise the old rails would end 13&deg; behind the new lip and the ball would still leave at 43.3&deg; (or hit the hood lip). The hood cover, plates, rack gear and right hood part have no rail or launch surface; they only rotate with the group, which is a reassembly step, not a new print. A new hood would waste four prints and risk a different fit.</p>
"""

# ------------------------------------------------------------------ PAGE 9
p9 = """
<h2><span class="no">10</span>Build guide: fit the fixed hood</h2>
<p>The build is six steps and needs only the two new ball guides. The numbers refer to the panels of Figure 7.</p>
""" + figure('fig7_build.png', 7,
             'Build guide. 1 Print the two new ball guides from master2.step. 2 Remove the old guides. 3 Loosen the hood clamp bolts and turn the hood group +13&deg; about the flywheel shaft. 4 Fit the new guides so both rail ends sit at the hood lip with the 1.65 mm gap. 5 Check the Hood Lock against the turned rack gear. 6 Set the flywheel rpm from the window table and test.', 's') + """
<div class="steps">
<div class="step"><b class="t"><span class="n">1</span>Print the two new ball guides</b><p>Slice the <b>Left</b> and <b>Right Ball Guide</b> from <code>master2.step</code> (fixed CAD). Each guide is 10,573 mm&sup3; (10.6 cm&sup3;). Print both in the same orientation, filament and settings as the old guides; the hook end and the mounting holes are unchanged, the rail is 13&deg; (21.9 mm) longer.</p></div>
<div class="step"><b class="t"><span class="n">2</span>Remove the old ball guides</b><p>Unscrew and remove both old guides. Keep the screws, washers and the hook pieces: the new guides use the same hook and holes. Do not remove the flywheel or the hood posts.</p></div>
<div class="step"><b class="t"><span class="n">3</span>Turn the hood group +13&deg;</b><p>Loosen the hood clamp bolts (2 on each hood plate). Turn the whole hood group (plates, rack gear, right hood part, hood cover) by <b>13&deg;</b> about the flywheel shaft until the hood lip sits at the new position: the lip moves <b>21.5 mm along its arc</b> (14.3 mm straight) and the release point rises 10.9 mm (z 10.887 &rarr; 11.316 in). Use the rack gear teeth as the reference. Tighten the clamps.</p></div>
<div class="step"><b class="t"><span class="n">4</span>Fit the new guides</b><p>Put the Left and Right guide on the same hooks. Check that <b>both rail ends sit at the hood lip with the same small gap as the CAD: 1.65 mm (0.065 in)</b>. Tighten the guide screws. The ball must roll freely between the rails and the drum: no pinch, no gap that can catch the ball seam.</p></div>
<div class="step"><b class="t"><span class="n">5</span>Check the Hood Lock</b><p>The turned rack gear now touches the Hood Lock by <b>0.47 mm&sup3;</b> on one tooth (before: 0.45 mm clear). Turn the hood through its full range by hand. If the lock catches or the hood springs back, sand the lock face a little and check again. The hood must move smoothly by hand at every angle from 40&deg; to 70&deg;.</p></div>
<div class="step"><b class="t"><span class="n">6</span>Set the speed and test</b><p>The hood is now at <b>56.3&deg;</b> (was 43.3&deg;). Use the app solver or the table: 10 in &rarr; 3,297&ndash;3,811 rpm (sweet 3,554); 12 in &rarr; 3,582&ndash;4,120 (3,851); 15 in &rarr; 4,532&ndash;5,050 (4,791) in state 0. A scoring shot enters the open CELL and stays in the pocket.</p></div>
</div>
<div class="box amber"><p><b>Stop points before shooting:</b> both rail ends at the hood lip (1.65 mm gap, ball free); hood moves by hand 40&ndash;70&deg; with the Hood Lock fitted; flywheel rpm from the solver for the real distance; first test 12 in, state 0, 3,851 rpm.</p></div>
"""

# ------------------------------------------------------------------ PAGE 10
p10 = """
<h2><span class="no">11</span>Set the flywheel speed and test with the app</h2>
<p>Open the <code>biobuzz-xray</code> app. Set <b>Hood angle = 56.3&deg;</b> (the slider runs 40&ndash;70&deg;; the old value 43.3&deg; is the one that shows &ldquo;no RPM scores&rdquo;). Set the robot distance and the HIVE state. The solver card then shows the rpm range that scores, the sweet-spot rpm and the exit speed; the status line shows whether the current rpm scores and with how much clearance.</p>
<table>
<tr><th>Distance (state 0)</th><th class="n">10 in</th><th class="n">12 in</th><th class="n">14 in</th><th class="n">15 in</th><th class="n">16 in</th></tr>
<tr><td>Window (rpm)</td><td class="n">3,297&ndash;3,811</td><td class="n">3,582&ndash;4,120</td><td class="n">4,076&ndash;4,634</td><td class="n">4,532&ndash;5,050</td><td class="n">5,280&ndash;5,621</td></tr>
<tr><td>Sweet spot (rpm)</td><td class="n">3,554</td><td class="n">3,851</td><td class="n">4,355</td><td class="n">4,791</td><td class="n">5,451</td></tr>
<tr class="hl"><td>At the old hood angle 43.3&deg;</td><td class="n m" colspan="5">the solver reports no scoring rpm at every distance and both states (matches section 4)</td></tr>
</table>
<p>Shoot from 10&ndash;15 in when the field permits: the rim clearance falls from 3.3 in at 10 in to 1.3 in at 15 in. If a shot misses with the fixed hood, the solver zone tells you why: below the window the ball clips the lip, above it the roof ridge or it flies over the CELL.</p>
<h2 style="margin-top:3mm"><span class="no">12</span>Test log and files</h2>
<div class="two">
<div>
<h3>What was run</h3>
<table>
<tr><th>Check</th><th class="n">Result</th></tr>
<tr><td>App unit tests (<code>node test/model.test.js</code>)</td><td class="n">152 passed, 0 failed</td></tr>
<tr><td>Old-hood exhaustive scan (90,150 shots)</td><td class="n">0 scores; best &minus;1.82 in</td></tr>
<tr><td>Old-hood 1 rpm brute force, y 7.39&ndash;12 in</td><td class="n">0 scores; best &minus;15.630 in (s0)</td></tr>
<tr><td>Fixed hood, 12 in, 1 rpm scan</td><td class="n">539 rpm values score, 3,582&ndash;4,120</td></tr>
<tr><td>Independent RK4 against app trace</td><td class="n">0.0052 mm max error</td></tr>
<tr><td>Vacuum closed form against model</td><td class="n">0.0002 in max error</td></tr>
<tr><td>Solver against full flight trace</td><td class="n">300 / 300 agree</td></tr>
<tr><td>Monte Carlo, 600 draws</td><td class="n">old 0.8% / new 100% windows</td></tr>
<tr><td>ML surrogate, 30,000 shots</td><td class="n">AUC 0.998; limits 50.0&deg; / 45.0&deg;</td></tr>
</table>
</div>
<div>
<h3>Files in <code>docs/hood_fix_paper/</code></h3>
<ul class="small">
<li><code>Hood_Fix_Paper.pdf</code> / <code>.html</code> &mdash; this paper</li>
<li><code>analysis/analyze.js</code> &mdash; all app-model scans (geometry, bounds, map, windows, Monte Carlo, ML data, trajectories)</li>
<li><code>analysis/checks.js</code>, <code>checks.py</code> &mdash; brute force, fast-solver check, independent RK4 and closed forms</li>
<li><code>analysis/ml.py</code>, <code>out/ml.csv</code>, <code>out/ml_metrics.json</code> &mdash; ML surrogate</li>
<li><code>analysis/figlib.py</code>, <code>figures.py</code>, <code>build_paper.py</code> &mdash; figures and this document</li>
<li><code>analysis/out/*.json</code>, <code>analyze.log</code>, <code>ml.log</code> &mdash; raw results</li>
<li><code>figures/fig1_geometry.png</code> &hellip; <code>fig7_build.png</code></li>
<li><code>cad/Left_Ball_Guide.step</code>, <code>cad/Right_Ball_Guide.step</code> &mdash; the two parts to print, one solid each, print-ready (flat side on z = 0); <code>cad/README.md</code>, <code>cad/parts_preview.png</code>, <code>cad/parts_report.json</code>, <code>cad/export_print_parts.py</code></li>
</ul>
<p class="small" style="margin-top:2mm"><b>To reproduce</b> (run all from <code>docs/hood_fix_paper/analysis/</code>): <code>node analyze.js</code> (about 47 s), then <code>node checks.js</code>, <code>python checks.py</code>, <code>python ml.py</code>, <code>python figures.py</code>, <code>python build_paper.py</code>.</p>
</div>
</div>
<div class="box"><p><b>Answer in one sentence:</b> the fix is necessary because at the old 43.3&deg; launch angle the ball leaves too flat to reach the CELL opening from any legal robot distance or flywheel speed (0 of 90,150 shots; best miss 1.82 in), while at 56.3&deg; the same launcher scores over a wide rpm window from 7.4 to 16.4 in &mdash; and the only parts that must be reprinted to get there are the two ball guides. <b>Not verified on a real robot: field-test the first shots at 12 in, state 0, 3,851 rpm.</b></p></div>
"""

pages = [
    page(p1, 1, 'Cover'),
    page(p2, 2, '1. What the fix changes'),
    page(p3, 3, '2. The physics model &middot; 3. Why the old hood fails'),
    page(p4, 4, '4. Full score map and exhaustive search'),
    page(p5, 5, '5. Fixed hood: windows and sweet spot'),
    page(p6, 6, '6. Robustness &middot; 7. Independent checks'),
    page(p7, 7, '8. Machine-learning check'),
    page(p8, 8, '9. What to reprint and what to reuse'),
    page(p9, 9, '10. Build guide'),
    page(p10, 10, '11. Set the speed &middot; 12. Test log'),
]

html = ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Why the BIOBUZZ hood fix is necessary</title>'
        '<style>' + CSS + '</style></head><body>' + ''.join(pages) + '</body></html>')
out = os.path.join(ROOT, 'Hood_Fix_Paper.html')
open(out, 'w', encoding='utf-8').write(html)
print('wrote', out, len(html), 'bytes')
