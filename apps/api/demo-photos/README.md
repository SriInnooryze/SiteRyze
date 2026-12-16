# Demo photos

`npm run demo:reset` loads the photos in each folder into that demo business's site:

| File | Where it goes |
| --- | --- |
| `banner.jpg` | Home page banner |
| `gallery-1.jpg`, `gallery-2.jpg`, ... | Every gallery section, in order |
| `coach-1.jpg`, ... | The Team section (fitness studio) |

JPG, PNG or WebP. `photos.json` holds each file's caption, licence and, for coaches, name, role
and bio. A coach listed in `photos.json` without a photo file shows with their initials.

To use your own photos, replace the files (keep the names), update `photos.json`, and run
`npm run demo:reset` again. For your own photos, leave `licence` empty or write "Own photo".

## Credits

All current photos are from Unsplash under the Unsplash Licence (free to use, including
commercially; credit appreciated but not required): https://unsplash.com/license

| File | Shows | Photographer | Source |
| --- | --- | --- | --- |
| `apex-hydraulics/banner.jpg` | Factory floor | Cemrecan Yurtman | https://unsplash.com/photos/hwIrgD8FC8M |
| `apex-hydraulics/gallery-1.jpg` | Cylinder repair | Sergei Nikulin | https://unsplash.com/photos/hlcmHZNTjP0 |
| `apex-hydraulics/gallery-2.jpg` | Hydraulic cylinders | David Birozy | https://unsplash.com/photos/sWGevRzzsuU |
| `apex-hydraulics/gallery-3.jpg` | Pumps and plant equipment | Crystal Kwok | https://unsplash.com/photos/mhUsz2ezlXQ |
| `apex-hydraulics/gallery-4.jpg` | Seals cut to size | Zoshua Colah | https://unsplash.com/photos/Q5swzOgCkgo |
| `pulse-fitness/banner.jpg` | Small-group strength class | Sven Mieke | https://unsplash.com/photos/Lx_GDv7VA9M |
| `pulse-fitness/gallery-1.jpg` | Small-group strength | Geert Pieters | https://unsplash.com/photos/3RnkZpDqsEI |
| `pulse-fitness/gallery-2.jpg` | Yoga | Christian Harb | https://unsplash.com/photos/UGNGnSdEklQ |
| `pulse-fitness/gallery-3.jpg` | Strength training | Samuel Girven | https://unsplash.com/photos/VJ2s0c20qCo |
| `pulse-fitness/gallery-4.jpg` | HIIT | Spencer Davis | https://unsplash.com/photos/0ShTs8iPY28 |

The coach names on the fitness site are fictional, like the businesses, and have no photos.
