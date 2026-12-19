# Laguna Reef gallery

[Live aquarium](https://laguna-reef-3d.nitrogen2772.chatgpt.site/) · [Project overview](../README.md) · [Five MP4 videos](../README.md#videos)

## Current build

These frames use the aquarium's software renderer. Select a landscape preview to open its 3840 × 2160 original. The portrait captures show the same simulation in a narrower viewport.

| Scene | Landscape | Portrait |
| --- | --- | --- |
| **Day** <br> 0 s | [![day in landscape](images/day.jpg)](images/uhd-day.jpg) | <a href="images/mobile-day.jpg"><img src="images/mobile-day.jpg" width="118" alt="day in portrait"></a> |
| **Feeding** <br> 6 s | [![feeding in landscape](images/feeding.jpg)](images/uhd-feeding.jpg) | <a href="images/mobile-feeding.jpg"><img src="images/mobile-feeding.jpg" width="118" alt="feeding in portrait"></a> |
| **Passing** <br> 16.5 s | [![passing in landscape](images/passing.jpg)](images/uhd-passing.jpg) | <a href="images/mobile-passing.jpg"><img src="images/mobile-passing.jpg" width="118" alt="passing in portrait"></a> |
| **Dusk** <br> 20 s | [![dusk in landscape](images/dusk.jpg)](images/uhd-dusk.jpg) | <a href="images/mobile-dusk.jpg"><img src="images/mobile-dusk.jpg" width="118" alt="dusk in portrait"></a> |
| **Night** <br> 28.5 s | [![night in landscape](images/night.jpg)](images/uhd-night.jpg) | <a href="images/mobile-night.jpg"><img src="images/mobile-night.jpg" width="118" alt="night in portrait"></a> |
| **Dawn** <br> 45 s | [![dawn in landscape](images/dawn.jpg)](images/uhd-dawn.jpg) | <a href="images/mobile-dawn.jpg"><img src="images/mobile-dawn.jpg" width="118" alt="dawn in portrait"></a> |

## Passing and feeding

[Watch the synchronized comparison](video/Aquarium-Before-After.mp4). The earlier build is on top and the corrected build is below.

| Head-on pass at 16.6 s | Feeding at 7.4 s |
| --- | --- |
| ![Blue tang and royal gramma before and after the change](archive/passing/after3.jpg) | ![Feeding before and after the change](archive/passing/after9.9.jpg) |

In the original pass, the larger fish covered 83.5% of the smaller silhouette. Distance between fish centers alone could leave overlapping outlines in the camera view. The new steering logic anticipates the encounter and checks the projected edges of the moving fish.

In three repeatable runs, 368 of 478 sampled frames contained overlapping fish before the change. The same sampling schedule found no overlaps after the change. These counts describe the sampled runs. The automated [passing tests](../tests/passing.test.mjs) check the projected boundaries separately.

[Original pass](archive/passing/oldwidenomask.png) · [Feeding on desktop](archive/passing/oldwidefeedmask.png) · [Feeding in portrait](archive/passing/oldphonefeedmask.png)

## Reference screenshots

| Daylight reference | Night reference |
| --- | --- |
| ![Original daylight reference](../src/reference/original.webp) | ![Original night reference](../src/reference/night.webp) |

## Earlier builds

### First reef

[Original prototype video](video/Aquarium.mp4) · [All nine frames](archive/first-reef/)

[![Contact sheet of the first nine frames](archive/first-reef/contact.jpg)](archive/first-reef/contact.jpg)

[0 s](archive/first-reef/still0.jpg) · [2 s](archive/first-reef/still1.jpg) · [4 s](archive/first-reef/still2.jpg) · [6 s](archive/first-reef/still3.jpg) · [8 s](archive/first-reef/still4.jpg) · [10 s](archive/first-reef/still5.jpg) · [12 s](archive/first-reef/still6.jpg) · [14 s](archive/first-reef/still7.jpg) · [16 s](archive/first-reef/still8.jpg)

### Lighting

[Watch one cycle](video/Aquarium-Day-Night.mp4)

[![The water fades to black and returns to daylight](archive/lighting/cycle-check.jpg)](archive/lighting/cycle-check.jpg)

[Day](archive/lighting/night0.jpg) · [Dusk](archive/lighting/night1.jpg) · [Night](archive/lighting/night2.jpg) · [Dawn](archive/lighting/night3.jpg) · [Next day](archive/lighting/night4.jpg)

### First 4K build

[4K video](video/Aquarium-4K.mp4) · [Day](archive/uhd/frame0.jpg) · [Swimming](archive/uhd/frame1.jpg) · [Night](archive/uhd/frame2.jpg) · [Dawn](archive/uhd/frame3.jpg)

![Close-up of the flame angelfish](archive/uhd/fire.jpg)
