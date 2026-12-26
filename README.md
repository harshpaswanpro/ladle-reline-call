# One more heat?

> **When does a steel ladle need new bricks?** A camera and a forecast give 56 heats a lining. Counting heats gives 43.

When should a steel plant take a ladle out and replace its bricks? You stand in a 3D steel plant in front of a glowing ladle, read the camera after every heat (batch of steel), and make the call.

**[Open the ladles](https://harshpaswanpro.github.io/ladle-reline-call/)**

![A glowing ladle on its side in a dark steel plant](assets/hall.jpg)

**Take one shift.** The numbers around the mouth are what the camera saw, and they can be wrong. Choose one more heat or new bricks. When you stop, the ladle cools down and shows the real bricks. Then compare four rules on 1,000 linings.

![Camera readings in mm around the mouth of the ladle](assets/play.jpg)
![The real bricks after you stop](assets/bricks.jpg)
![Each glowing slab is one heat](assets/compare.jpg)

## The problem

Cameras can now measure the brick inside a hot ladle. Someone still has to decide what to do with a reading that may be wrong, because of dust, or slag stuck to the wall that hides a thin spot. Stop early and good brick is thrown away. Stop late and steel can break through.

## What it found

Every rule was set so that about 1 lining in 100 ends below the safe limit, then tested on 1,000 new simulated linings:

| Rule | Heats per lining | With a poor camera |
|---|---|---|
| Count the heats | 43 | 43 |
| Latest reading | 54 | 49 |
| Middle of the last five readings | 54 | 50 |
| Readings and forecast | 56 | 54 |
| *If you could see every brick* | *58* | *58* |

- **Most of the gain comes from having a camera at all.** The forecast adds only 2 heats when the camera is good.
- **The forecast earns its place when the camera is poor:** 5 more heats than the latest reading, with twice the error, 40% of pictures lost and slag on 20% of spots.
- **A reading at the limit is already too late.** If the plant waits until a reading shows 50 mm, 16% of linings end below 50 mm.
- **The forecast is closer to the truth:** typically 2.7 mm off, against 8.7 mm for one reading.

![Heats per lining for each rule](assets/heats.png)

## How it works

- `src/ladle/model.py` wears 12 parts of the slag line heat by heat. Wear depends on treatment time, temperature and iron oxide in the slag, with one side wearing faster and a few sudden brick losses.
- The wear rate is learned by linear regression from 300 old linings. It only uses what a plant would know: brick left at the end, and the heats each lining saw.
- A Kalman filter corrects the forecast with each reading. Bricks do not grow back, so a reading that is suddenly much thicker is treated as stuck slag.
- `web/` runs the same model in the browser. A test checks that it matches Python.

```
pip install -e ".[dev]"
python -m ladle        # writes reports/, assets/heats.png and web/data.json
pytest -q
npm install && npm run build
```

## Limits

Everything is simulated (`config.yml`). I had no plant or company data. Wear per heat was set near a [published range of 1.3 to 3.6 mm](https://link.springer.com/article/10.1007/BF01406881). The forecast has an advantage here, because the made-up wear follows the kind of formula it learns. Real ladles also fail at the bottom, the plug and the slide gate, which are left out. The 1 in 100 risk is for comparing rules and is not a safety standard. Not for use in a plant.

A practice project by Harsh Paswan. Not connected to any company.

**[See all my projects](https://harshpaswanpro.github.io/)** in one room.
