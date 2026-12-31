# ML surrogate check for the hood-fix paper.
# Trains small numpy models on simulated shots (out/ml.csv, from the app physics model) and checks that a model
# that only sees (angle, distance, rpm, state) learns the same "no score at 43.3 deg" boundary.
# Run: python docs/hood_fix_paper/analysis/ml.py
import csv, json, math, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
rng = np.random.default_rng(20261230)

rows = []
with open(os.path.join(OUT, 'ml.csv'), newline='') as f:
    for r in csv.DictReader(f):
        rows.append([float(r['angle']), float(r['y']), float(r['rpm']), float(r['state']),
                     1.0 if r['score'] == '1' else 0.0, float(r['margin']), float(r['speed_in_s'])])
A = np.array(rows, dtype=np.float64)
X_raw = A[:, :4]          # angle, y, rpm, state (only settings the team chooses)
y = A[:, 4]
margin = A[:, 5]
N = len(y)
print('shots', N, 'score rate', y.mean())

# 80/20 split
perm = rng.permutation(N)
ntr = int(0.8 * N)
tr, te = perm[:ntr], perm[ntr:]


def feats(Xr):
    a, yy, rpm, st = Xr.T
    a = (a - 55.0) / 10.0
    yy = (yy - 26.0) / 12.0
    rpm = (rpm - 3000.0) / 1800.0
    st = st * 2 - 1
    cols = [a, yy, rpm, st, a * a, yy * yy, a * yy, a * rpm, yy * rpm, a * st, yy * st, rpm * st]
    return np.stack(cols, axis=1)


Xtr, Xte = feats(X_raw[tr]), feats(X_raw[te])
ytr, yte = y[tr], y[te]


def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -40, 40)))


def auc(y_true, s):
    order = np.argsort(s)
    ranks = np.empty(len(s)); ranks[order] = np.arange(1, len(s) + 1)
    n1 = y_true.sum(); n0 = len(y_true) - n1
    return (ranks[y_true == 1].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)


def metrics(y_true, p):
    yh = p >= 0.5
    tp = np.sum((yh == 1) & (y_true == 1)); fp = np.sum((yh == 1) & (y_true == 0))
    fn = np.sum((yh == 0) & (y_true == 1)); tn = np.sum((yh == 0) & (y_true == 0))
    prec = tp / max(1, tp + fp); rec = tp / max(1, tp + fn); f1 = 2 * prec * rec / max(1e-9, prec + rec)
    return {'acc': float((tp + tn) / len(y_true)), 'precision': float(prec), 'recall': float(rec), 'f1': float(f1),
            'auc': float(auc(y_true, p)), 'tp': int(tp), 'fp': int(fp), 'fn': int(fn), 'tn': int(tn)}


# ---- logistic regression (baseline), full-batch gradient descent with L2 ----
def train_logreg(X, t, steps=4000, lr=0.15, l2=1e-4):
    w = np.zeros(X.shape[1]); b = 0.0
    n = len(t)
    for _ in range(steps):
        p = sigmoid(X @ w + b)
        g = (p - t) / n
        w -= lr * (X.T @ g + l2 * w); b -= lr * g.sum()
    return lambda Z: sigmoid(Z @ w + b)


# ---- 1-hidden-layer MLP (tanh), Adam, mini-batch ----
def train_mlp(X, t, hidden=28, epochs=90, bs=256, lr=3e-3, seed=1):
    r = np.random.default_rng(seed)
    d = X.shape[1]
    W1 = r.normal(0, math.sqrt(2.0 / d), (d, hidden)); b1 = np.zeros(hidden)
    W2 = r.normal(0, math.sqrt(2.0 / hidden), hidden); b2 = 0.0
    params = [W1, b1, W2, np.array([b2])]
    m = [np.zeros_like(p) for p in params]; v = [np.zeros_like(p) for p in params]
    step = 0
    n = len(t)
    for ep in range(epochs):
        idx = r.permutation(n)
        for s in range(0, n, bs):
            j = idx[s:s + bs]
            xb, tb = X[j], t[j]
            h = np.tanh(xb @ W1 + b1)
            z = h @ W2 + params[3][0]
            p = sigmoid(z)
            dz = (p - tb) / len(j)
            gW2 = h.T @ dz + 1e-5 * W2; gb2 = dz.sum()
            dh = np.outer(dz, W2) * (1 - h * h)
            gW1 = xb.T @ dh + 1e-5 * W1; gb1 = dh.sum(axis=0)
            grads = [gW1, gb1, gW2, np.array([gb2])]
            step += 1
            for i in range(4):
                m[i] = 0.9 * m[i] + 0.1 * grads[i]
                v[i] = 0.999 * v[i] + 0.001 * grads[i] ** 2
                mh = m[i] / (1 - 0.9 ** step); vh = v[i] / (1 - 0.999 ** step)
                params[i] -= lr * mh / (np.sqrt(vh) + 1e-8)
        if ep % 15 == 0 or ep == epochs - 1:
            h = np.tanh(X @ params[0] + params[1]); p = sigmoid(h @ params[2] + params[3][0])
            print('  epoch', ep, 'train bce', round(float(-np.mean(t * np.log(p + 1e-9) + (1 - t) * np.log(1 - p + 1e-9))), 4), flush=True)
    def pred(Z):
        h = np.tanh(Z @ params[0] + params[1]); return sigmoid(h @ params[2] + params[3][0])
    return pred


print('logistic regression ...', flush=True)
lr_pred = train_logreg(Xtr, ytr)
m_lr = metrics(yte, lr_pred(Xte))
print('logreg test', m_lr, flush=True)

print('MLP ...', flush=True)
mlp_pred = train_mlp(Xtr, ytr)
m_mlp = metrics(yte, mlp_pred(Xte))
print('mlp test', m_mlp, flush=True)

# baseline: always "no score"
m_base = metrics(yte, np.zeros(len(yte)))
print('always-no baseline', m_base, flush=True)

# permutation importance on the test set (AUC drop when one raw feature is shuffled)
base = auc(yte, mlp_pred(Xte))
imp = {}
for k, nm in enumerate(['angle', 'y', 'rpm', 'state']):
    Xs = Xte.copy(); rs = np.random.default_rng(5 + k)
    # shuffle inside the raw features -> rebuild engineered features
    raw = X_raw[te].copy(); raw[:, k] = raw[rs.permutation(len(raw)), k]
    imp[nm] = float(base - auc(yte, mlp_pred(feats(raw))))
print('importance', imp, flush=True)

# score probability over a dense grid, from the MLP and from the solver output (labelled shots)
angles = np.arange(40, 70.01, 0.5)
ys = np.arange(7.5, 44.5, 0.5)
rpms = np.arange(1500, 6001, 50)
st = 0
best = []   # max P(score) over (y, rpm) for each angle, per state
for state in (0, 1):
    for a in angles:
        bestp = 0.0
        for yy in ys:
            Xg = np.stack([np.full(len(rpms), a), np.full(len(rpms), yy), rpms.astype(float),
                           np.full(len(rpms), float(state))], axis=1)
            pp = mlp_pred(feats(Xg))
            bestp = max(bestp, float(pp.max()))
        best.append([float(a), int(state), bestp])
best = np.array(best)
json_res = {'n': int(N), 'scoreRate': float(y.mean()), 'logreg': m_lr, 'mlp': m_mlp, 'baseline': m_base,
            'importance_auc_drop': imp, 'boundary': []}
for state in (0, 1):
    sub = best[best[:, 1] == state]
    over = sub[sub[:, 2] >= 0.5]
    under = sub[sub[:, 2] < 0.5]
    json_res['boundary'].append({'state': int(state), 'minAngleP50': float(over[:, 0].min()) if len(over) else None,
                                 'maxAngleBelowP50': float(under[:, 0].max()) if len(under) else None,
                                 'pAt43_3': float(sub[np.isclose(sub[:, 0], 43.0)][:, 2].max()) if len(sub[np.isclose(sub[:, 0], 43.0)]) else None})
# P(score) at the exact old and new angles, best over y and rpm
def pbest(angle):
    res = {}
    for state in (0, 1):
        bp = 0.0
        for yy in ys:
            Xg = np.stack([np.full(len(rpms), angle), np.full(len(rpms), yy), rpms.astype(float),
                           np.full(len(rpms), float(state))], axis=1)
            bp = max(bp, float(mlp_pred(feats(Xg)).max()))
        res[state] = bp
    return res
json_res['pBest43_3'] = pbest(43.3)
json_res['pBest56_3'] = pbest(56.3)
json_res['grid'] = [[float(a), int(s), float(p)] for a, s, p in best]
with open(os.path.join(OUT, 'ml_metrics.json'), 'w') as f:
    json.dump(json_res, f)
print(json.dumps({k: v for k, v in json_res.items() if k != 'grid'}, indent=1), flush=True)
print('done')
