#!/usr/bin/env python3
"""Writes the game's own radio track, "Marlin Bay Nights": an original synth piece made entirely by this script.

    python3 tools/make_radio_track.py out.wav
    ffmpeg -y -i out.wav -b:a 192k assets/radio/marlin-bay-nights.mp3

Needs numpy. Everything is generated from the numbers below: no samples, no recordings.
"""
import sys
import wave

import numpy as np

SR = 44100
BPM = 104
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 40
N = int((BARS * BAR + 3) * SR)
rng = np.random.default_rng(7)


def hz(m):
    return 440 * 2 ** ((m - 69) / 12)


def lowpass(x, fc, order=2):
    """A smooth low-pass done on the whole signal at once."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** (2 * order)), len(x))


def highpass(x, fc, order=2):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * (1 - 1 / np.sqrt(1 + (f / fc) ** (2 * order))), len(x))


def shape(n, attack, decay, sustain, release):
    """Volume over one note: up, down to a held level, then out."""
    t = np.arange(n) / SR
    e = sustain + (1 - sustain) * np.exp(-t / max(decay, 1e-4))
    e *= np.minimum(1, t / max(attack, 1e-4))
    e *= np.clip((n / SR - t) / max(release, 1e-4), 0, 1)
    return e


def saw(freq, n, detune=(0.0,), phase=0.0):
    t = np.arange(n) / SR
    out = np.zeros(n)
    for i, d in enumerate(detune):
        f = freq * 2 ** (d / 1200)
        out += 2 * ((f * t + phase + 0.37 * i) % 1) - 1
    return out / len(detune)


def put(buf, t0, sig):
    i = int(t0 * SR)
    j = min(len(buf), i + len(sig))
    if i < len(buf):
        buf[i:j] += sig[: j - i]


# i, VI, III, VII in A minor. (bass note, chord notes)
CHORDS = [(45, (57, 60, 64)), (41, (57, 60, 65)), (48, (55, 60, 64)), (43, (55, 59, 62))]
# section per bar: which layers play
INTRO, A, B, BREAK, OUT = 'intro', 'a', 'b', 'break', 'out'
PLAN = [INTRO] * 4 + [A] * 8 + [B] * 8 + [BREAK] * 4 + [B] * 8 + [A] * 4 + [OUT] * 4
assert len(PLAN) == BARS

pad = np.zeros(N)
bass = np.zeros(N)
arp_l = np.zeros(N)
arp_r = np.zeros(N)
lead = np.zeros(N)
kick = np.zeros(N)
snare = np.zeros(N)
hats = np.zeros(N)
duck = np.ones(N)            # everything but the drums dips a little on each kick

# the tune in the B sections, two bars of it per chord pair: (beat, length in beats, note)
TUNE = [
    [(0, 1.5, 76), (1.5, 0.5, 74), (2, 1, 72), (3, 1, 69)],
    [(0, 2, 69), (2, 1, 72), (3, 1, 77)],
    [(0, 1.5, 76), (1.5, 0.5, 79), (2, 2, 76)],
    [(0, 1, 74), (1, 1, 71), (2, 2, 67)],
    [(0, 1, 81), (1, 1, 79), (2, 1, 76), (3, 1, 72)],
    [(0, 2, 77), (2, 1, 76), (3, 1, 72)],
    [(0, 1.5, 79), (1.5, 0.5, 76), (2, 2, 72)],
    [(0, 3, 74), (3, 1, 71)],
]

b_count = 0
for bar, sec in enumerate(PLAN):
    t_bar = bar * BAR
    root, notes = CHORDS[bar % 4]
    drums = sec in (A, B)
    # pad: three slightly detuned saws per note, slow in and out
    n = int(BAR * SR * 1.08)
    for m in notes:
        put(pad, t_bar, saw(hz(m), n, (-9, 0, 8)) * shape(n, 0.35, 3, 0.8, 0.5) * 0.21)
    put(pad, t_bar, saw(hz(root + 12), n, (-6, 5)) * shape(n, 0.35, 3, 0.8, 0.5) * 0.1)
    # bass: eighth notes on the root, the octave on the off-beats of the second half
    if sec in (A, B, OUT):
        for k in range(8):
            m = root if (k < 5 or k % 2 == 0) else root + 12
            n = int(BEAT / 2 * SR * 0.92)
            put(bass, t_bar + k * BEAT / 2, saw(hz(m), n, (-4, 4)) * shape(n, 0.004, 0.16, 0.45, 0.03) * 0.5)
    # arp: sixteenth notes up and down the chord over two octaves
    if sec != OUT or bar < BARS - 2:
        ladder = [notes[0], notes[1], notes[2], notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 12, notes[0] + 12]
        vol = 0.17 if sec in (INTRO, BREAK, OUT) else 0.16
        for k in range(16):
            m = ladder[k % 8] + (12 if sec == BREAK else 0)
            n = int(BEAT / 4 * SR * 1.8)
            s = saw(hz(m), n, (-5, 6)) * shape(n, 0.003, 0.07, 0.0, 0.02) * vol * (1.0 if k % 4 == 0 else 0.75)
            put(arp_l if k % 2 == 0 else arp_r, t_bar + k * BEAT / 4, s)
    # the tune
    if sec == B:
        for beat, length, m in TUNE[b_count % 8]:
            n = int(length * BEAT * SR * 0.96)
            t = np.arange(n) / SR
            vib = 1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 0.25)
            ph = np.cumsum(hz(m) * vib) / SR
            s = (2 * (ph % 1) - 1) * 0.55 + np.sin(2 * np.pi * ph) * 0.6
            put(lead, t_bar + beat * BEAT, s * shape(n, 0.02, 0.5, 0.55, 0.08) * 0.2)
        b_count += 1
    # drums
    if drums:
        for b in range(4):
            t0 = t_bar + b * BEAT
            n = int(0.3 * SR)
            t = np.arange(n) / SR
            f = 46 + 95 * np.exp(-t / 0.035)
            put(kick, t0, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11) * 0.8)
            i = int(t0 * SR)
            m = int(BEAT * SR)
            tt = np.arange(m) / SR
            duck[i:i + m] = np.minimum(duck[i:i + m], 1 - 0.5 * np.exp(-tt / 0.13))
            if b in (1, 3):   # snare with a short gated tail, the sound of the decade
                n = int(0.34 * SR)
                t = np.arange(n) / SR
                body = np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.05) * 0.5
                gate = np.where(t < 0.24, np.exp(-t / 0.2), np.exp(-(t - 0.24) / 0.015) * np.exp(-0.24 / 0.2))
                put(snare, t0, body + rng.standard_normal(n) * gate * 0.34)
        for k in range(16):
            n = int(0.05 * SR) if k % 4 != 2 else int(0.16 * SR)
            t = np.arange(n) / SR
            put(hats, t_bar + k * BEAT / 4, rng.standard_normal(n) * np.exp(-t / (0.012 if k % 4 != 2 else 0.05)) * (0.16 if k % 2 else 0.09))
    elif sec == BREAK and bar % 4 == 3:   # a snare run back into the tune
        for k in range(8):
            n = int(0.12 * SR)
            t = np.arange(n) / SR
            put(snare, t_bar + 2 * BEAT + k * BEAT / 4, (np.sin(2 * np.pi * 185 * t) * 0.4 + rng.standard_normal(n) * 0.3) * np.exp(-t / 0.04) * (0.35 + 0.08 * k))

pad = lowpass(pad, 1700) * duck
bass = lowpass(bass, 420, 3) * (0.5 + 0.5 * duck)
arp_l = lowpass(arp_l, 3600)
arp_r = lowpass(arp_r, 3600)
lead = lowpass(lead, 3000)
snare = highpass(lowpass(snare, 7000), 160)
hats = highpass(hats, 6500, 3)


def echo(x, beats, amount):
    d = int(beats * BEAT * SR)
    y = x.copy()
    y[d:] += x[:-d] * amount
    y[2 * d:] += x[:-2 * d] * amount * 0.5
    return y


left = pad + bass + kick + snare * 0.9 + hats * 0.9 + echo(arp_l, 0.75, 0.42) * duck + echo(lead, 0.75, 0.3) * 0.95
right = pad + bass + kick + snare * 0.9 + hats * 1.0 + echo(arp_r, 0.75, 0.42) * duck + echo(lead, 1.0, 0.3) * 0.95
shift = int(0.011 * SR)
right[shift:] += pad[:-shift] * 0.35          # the pad a touch later on the right: wider
left += np.roll(pad, shift * 2) * 0.2


def room(x, seed):
    """A hall: the signal run through a burst of fading noise."""
    m = int(2.2 * SR)
    t = np.arange(m) / SR
    ir = np.random.default_rng(seed).standard_normal(m) * np.exp(-t / 0.55)
    ir = lowpass(ir, 5000)
    size = 1 << int(np.ceil(np.log2(len(x) + m)))
    y = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[: len(x)]
    return y / np.sqrt(np.sum(ir ** 2))


wet_l = room(pad * 0.5 + arp_l + lead + snare * 0.7, 1)
wet_r = room(pad * 0.5 + arp_r + lead + snare * 0.7, 2)
left += wet_l * 0.22
right += wet_r * 0.22

mix = np.stack([left, right], 1)
fade_in = np.minimum(1, np.arange(N) / (0.4 * SR))
fade_out = np.clip((N - np.arange(N)) / (3.5 * SR), 0, 1)
mix *= (fade_in * fade_out)[:, None]
mix = np.tanh(mix * 1.15 / np.percentile(np.abs(mix), 99.7))    # gentle limiting
mix *= 0.89 / np.max(np.abs(mix))

out = sys.argv[1] if len(sys.argv) > 1 else 'marlin-bay-nights.wav'
with wave.open(out, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
print(out, round(N / SR, 1), 'seconds')
