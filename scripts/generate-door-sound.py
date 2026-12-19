"""Create the gentle, original door-reveal sound as a stereo PCM WAV file.

Usage: python scripts/generate-door-sound.py .deps/door-reveal.wav
The committed MP3 is encoded from this file for browser compatibility.
"""
import math
import random
import struct
import sys
import wave

RATE = 44100
DURATION = 2.32
SIZE = round(RATE * DURATION)
left = [0.0] * SIZE
right = [0.0] * SIZE
random_source = random.Random(270126)

# Two soft mechanical taps evoke a handle without an ominous creak.
for offset, strength in [(0.012, 0.13), (0.105, 0.07)]:
    filtered = 0.0
    for i in range(round(0.085 * RATE)):
        t = i / RATE
        filtered = 0.25 * random_source.uniform(-1, 1) + 0.75 * filtered
        knock = 0.38 * filtered + 0.12 * math.sin(2 * math.pi * 420 * t)
        sample = strength * knock * math.exp(-t * 45)
        index = round(offset * RATE) + i
        if index < SIZE:
            left[index] += sample
            right[index] += sample

# A gentle ascending music-box arpeggio, with a short, airy tail.
notes = [(392.0, 0.23, -0.35), (493.88, 0.45, 0.25),
         (587.33, 0.68, -0.15), (783.99, 0.94, 0.3)]
for frequency, offset, pan in notes:
    start = round(offset * RATE)
    for index in range(start, SIZE):
        t = (index - start) / RATE
        attack = 1 - math.exp(-t / 0.035)
        envelope = attack * math.exp(-t / 0.68)
        tone = (math.sin(2 * math.pi * frequency * t) * 0.82 +
                math.sin(2 * math.pi * frequency * 2.01 * t) * 0.13 * math.exp(-t / 0.28) +
                math.sin(2 * math.pi * frequency * 3.01 * t) * 0.035 * math.exp(-t / 0.16))
        sample = 0.1 * envelope * tone
        left[index] += sample * (1 - pan * 0.35)
        right[index] += sample * (1 + pan * 0.35)

# A little stereo reflection makes the notes feel soft instead of sharp.
for i in range(round(0.085 * RATE), SIZE):
    delay = round(0.085 * RATE)
    left[i] += right[i - delay] * 0.12
    right[i] += left[i - delay] * 0.12

peak = max(max(abs(x) for x in left), max(abs(x) for x in right))
scale = min(1.0, 0.42 / peak)
output = bytearray()
for i, (l_value, r_value) in enumerate(zip(left, right)):
    fade = min(1.0, max(0.0, (SIZE - 1 - i) / (0.25 * RATE)))
    output.extend(struct.pack('<hh', round(l_value * scale * fade * 32767),
                              round(r_value * scale * fade * 32767)))
with wave.open(sys.argv[1], 'wb') as wav:
    wav.setnchannels(2)
    wav.setsampwidth(2)
    wav.setframerate(RATE)
    wav.writeframes(output)
