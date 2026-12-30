"""Render the US finale cue. Optional authoring tool, never needed by the game.

Public domain source: John Stafford Smith, The Star Spangled Banner, piano
and words in B-flat, The University Society (New York, 1918), pp. 1642–43,
plate 467-2. Scan IMSLP #54846, https://imslp.org/wiki/Special:ReverseLookup/54846
Melody from the vocal staff, first stanza. New instrumentation for the game.
Run with pyFluidSynth, numpy, ffmpeg and TimGM6mb.sf2 installed locally.
"""
import base64
import json
import os
from pathlib import Path
import subprocess
import fluidsynth
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
RATE = 44100
# Quarter-note counts. B-flat major with the E naturals of the verse.
pickup = [(65, .75), (62, .25)]
verse = [
    [58, 62, 65], [(70, 1.5), (74, .5), 72], [70, 62, 64],
    [(65, 2), (65, .5), (65, .5)], [(74, 1.5), (72, .5), 70],
    [(69, 2), (67, .5), (69, .5)], [70, 70, 65],
]
melody = [pickup, *verse, [62, 58, *pickup], *verse, [62, 58, (74, .5), (74, .5)],
          [74, 75, 77], [(77, 2), (75, .5), (74, .5)], [72, 74, 75],
          [(75, 2), (75, .5), (75, .5)], [(74, 1.5), (72, .5), 70],
          [(69, 2), (67, .5), (69, .5)], [70, 62, 64], [(65, 2), (65, .5), (65, .5)],
          [70, 70, (70, .5), (69, .5)], [67, 67, 67],
          [72, (75, .5), (74, .5), (72, .5), (70, .5)],
          [70, 69, (65, .5), (65, .5)], [70, 72, (74, .5), (75, .5)],
          [(77, 2), (70, .5), (72, .5)], [(74, 1.5), (75, .5), 72], [(70, 3)]]
chords = {
    'B': (34, 50, 53, 58), 'F': (29, 48, 53, 57), 'V': (29, 51, 57, 60),
    'E': (27, 46, 51, 55), 'G': (31, 50, 55, 58), 'C': (36, 52, 55, 60),
    'D': (38, 53, 58, 62), 'M': (36, 51, 55, 60), 'S': (29, 53, 58, 62)
}
a = 'BBB BBV BDC FFF BVB FVF BDS BBF '
harmony = ('B '+a+a+'BBE BBV VVV VVV BVB FCC BDC FFV BBB EEM MVV SVF BVB BBV BVV BBB').split()
assert len(melody) == len(harmony)
events = []
voices = []


def note(ch, n, at, length, velocity):
    if ch in (0, 5):
        voices.append((at, length, n, velocity, ch))
    events.append((at, 1, ch, n, min(125, velocity)))
    events.append((at+length, 0, ch, n, 0))


def score():
    now = .035
    for bar, (line, changes) in enumerate(zip(melody, harmony)):
        beat = 60 / (75 if bar < 9 else 80 if bar < 24 else 77)
        beat *= {8: 1.06, 16: 1.06, 24: 1.13, 28: 1.16, 30: 1.11, 31: 1.21, 32: 1.36}.get(bar, 1)
        force = 84 if bar <= 8 else 92 if bar <= 16 else 88 if bar < 24 else 102
        beat_at = 0
        for event in line:
            n, size = event if isinstance(event, tuple) else (event, 1)
            pos, dur = now + beat * beat_at, beat * size
            strength = force + (9 if not beat_at else -1)
            # Brass leads the statement, strings and horns answer in octaves.
            note(0, n, pos, dur*.93, strength)
            note(1, n-12, pos+.009, dur*.96, strength-4)
            note(2, n, pos+.014, dur*.98, strength-8)
            if 8 <= bar < 16 or bar >= 25:
                note(3, n-12, pos+.011, dur*.89, strength-14)
            if bar >= 17:
                note(4, n+12, pos+.012, dur*.91, strength-38)
            beat_at += size
        assert beat_at == len(changes)
        for j, symbol in enumerate(changes):
            pos = now + j*beat
            root, *chord = chords[symbol]
            if bar == 32 and j:
                break
            accent = not j or bar in (17, 21, 25, 31)
            span = 2.92 if bar == 32 else .84 if accent else .59
            note(5, root, pos, beat*span, force-9 if accent else force-28)
            note(6, root+12, pos, beat*span, force-14)
            for k, pitch in enumerate(chord):
                note(7, pitch, pos+.008*k, beat*span, force-21 if accent else force-35)
                if accent and bar >= 9:
                    note(8, pitch, pos+.005*k, beat*span, force-37)
            if not j and bar:
                note(9, 36, pos, .23, 85 if bar < 17 else 100)
                note(10, root+12, pos, .51, force-7)
                if bar in (1, 9, 17, 25, 30, 32):
                    note(9, 49, pos, .72, 78)
            if bar == 32:
                continue
            roll = j == len(changes)-1 and bar in (0, 4, 8, 12, 16, 20, 24, 28, 29, 31)
            offsets = range(8) if roll else ([0, 4, 6] if j == 1 else [0, 6] if j == 2 else [0])
            for step in offsets:
                level = 32+step*9 if roll else (72 if not step else 39)
                note(9, 38, pos+beat*step/8, .065, level + (7 if bar > 16 else 0))
        now += beat * beat_at
    return now + 1.62


def render():
    length = score()
    sf = fluidsynth.Synth(gain=.33, samplerate=float(RATE))
    bank = sf.sfload(os.getenv('RR_SOUNDFONT', '/usr/share/sounds/sf2/TimGM6mb.sf2'))
    assert bank >= 0
    for ch, (patch, pan) in enumerate(zip([56, 60, 48, 57, 73, 58, 42, 48, 61, 0, 47],
                                          [60, 84, 37, 48, 83, 64, 78, 88, 37, 64, 60])):
        assert sf.program_select(ch, bank, 128 if ch == 9 else 0, patch) == 0
        sf.cc(ch, 10, pan)
        sf.cc(ch, 91, 35 if ch == 9 else 58)
    wave = np.empty(round(length * RATE)*2, dtype='<i2')
    start = 0
    for t, on, ch, n, v in sorted(events):
        end = round(t*RATE)
        if end > start:
            wave[2*start:2*end] = sf.get_samples(end-start)
        if on:
            sf.noteon(ch, n, v)
        else:
            sf.noteoff(ch, n)
        start = end
    wave[2*start:] = sf.get_samples(len(wave)//2-start)
    sf.delete()
    mp3 = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 's16le', '-ar', str(RATE),
                          '-ac', '2', '-i', '-', '-af', 'highpass=f=35,loudnorm=I=-15:TP=-2:LRA=9,afade=t=out:st=%.4f:d=1' % (length-1),
                          '-ar', str(RATE), '-b:a', '128k', '-f', 'mp3', '-'],
                         input=wave.tobytes(), capture_output=True, check=True).stdout
    # Supply the same melody and bass timings to devices without an MP3 decoder.
    notes = [[round(t * 100), round(d * 100), n, v, ch] for t, d, n, v, ch in voices]
    fallback = json.dumps([round(length, 2), notes], separators=(',', ':'))
    (ROOT/'js/anthem.js').write_text('// The Star Spangled Banner, 1918. See tools/anthem.py.\n'
                                     "window.IronGame.AnthemNotes=" + fallback + ";\n"
                                     "window.IronGame.Music.anthem='" + base64.b64encode(mp3).decode() + "';\n")
    print('Final cue', round(length, 2), 's', len(mp3), 'bytes')


if __name__ == '__main__':
    render()
