import { paddle } from './wheel';
import { star, halo, ripple } from '../scenery';
import { ease } from '../RitualProgress';
import { current, glint, air, spill, school } from './water';

// The routes follow the actual map features. Mask bridges and banks in front of the current.
export function lakeAtlas(c, art) {
    const bell = [883, 295];
    const routes = [
        'M293 171 Q324 193 270 192 Q228 190 201 194 Q190 197 209 204 Q232 207 231 220 Q233 226 270 226 C400 230 414 258 317 273 C240 288 267 304 371 314 Q424 317 424 338 Q422 371 461 367 C528 386 337 383 307 419 Q292 440 391 446 Q456 449 460 466 C499 469 457 501 509 515 C537 541 594 558 690 565 C804 572 797 601 802 665 S879 725 949 730 Q1050 737 1111 753',
        'M875 92 Q876 115 862 123 C832 155 913 140 935 169 C937 188 955 202 969 240 Q1004 289 976 318 C941 347 932 369 927 394 C920 410 1015 438 993 474 S845 510 857 566 C868 614 807 606 836 663 C858 705 939 705 987 717 Q1057 733 1111 753',
        'M220 618 Q279 634 342 642 C457 645 460 682 553 653 S601 616 685 634 S706 698 776 714 S848 764 944 757 S1066 766 1111 753',
        'M286 751 C272 709 323 679 404 699 S527 685 605 747 C683 806 738 801 818 779 Q880 754 953 778 C1013 795 1070 780 1111 753',
        'M1457 345 C1405 372 1381 321 1363 365 C1347 403 1457 408 1444 429 C1427 464 1343 465 1274 466 C1180 469 1076 421 1089 489 C1100 536 1013 519 946 559 C912 579 870 579 861 632 C854 678 950 700 1003 705 Q1074 714 1111 753',
        'M321 454 Q397 465 424 507 C464 569 572 435 579 372 C584 288 674 345 752 362 C827 379 871 348 883 295',
        'M1081 516 C1167 474 1246 578 1334 518 S1492 526 1477 425 C1471 388 1505 378 1513 409 Q1517 434 1548 453',
        'M865 776 C687 832 635 676 798 653 Q911 637 928 599 C968 540 813 556 894 466 S1067 394 1019 299 S987 185 1063 146 Q1110 124 1116 53',
    ];
    const shallows = 'M220 630 C266 616 299 643 357 648 Q460 672 537 659';
    const surfaceAdditions = new Path2D(
        'M259 602 Q271 560 387 581 Q445 586 446 619 L409 648 Q304 666 264 628Z M1387 356 Q1423 317 1428 298 Q1479 265 1519 320 L1503 360 Q1447 387 1387 356Z',
    );
    const emptyHeart = new Path2D(
        'M760 766 Q755 664 828 647 L881 637 Q945 663 959 768 Q929 837 844 824 Q773 809 760 766Z',
    );
    const hidden = [
        // The spillway and the decks of the two bridges.
        'M174 176 L239 168 233 192 208 191 186 195 Z M431 425 L507 444 495 461 445 452 Z M772 652 L783 646 Q789 639 812 645 L828 651 L826 678 H815 V658 Q803 648 790 659 V679 L773 683Z',
        // The high aqueduct passes behind the pines before it resurfaces.
        'M920 199 L1025 190 1019 219 913 236Z M881 327 L927 307 979 313 1030 307 997 363 926 373 911 377 865 368Z M876 390 L882 378 980 375 994 399 965 391 948 389 935 394 916 388 906 394Z M889 577 H922 V598 L915 588 904 582 897 589 V604 H889Z',
        'M298 591 L416 588 410 632 388 622 370 635 367 643 355 638 334 638 331 630 300 635 Z M633 657 H653 V699 H633Z M664 691 Q693 674 715 699 L712 716 706 718 698 695 683 694 673 710 658 710Z',
        'M306 690 H338 V702 H306Z M474 738 L502 718 514 730 497 752Z M788 834 L823 803 835 810 861 775 866 794 884 784 897 766 902 778 913 755 925 780 940 811 950 778 973 832Z',
        'M902 651 L968 667 1057 693 1053 706 995 703 915 680Z M1166 488 L1206 485 1213 505 1157 510Z M1400 350 L1427 324 L1492 330 L1494 356 1445 366 1422 363Z',
        'M476 468 L502 424 522 423 518 461 503 492Z M565 289 L605 287 617 310 557 314Z',
        'M1375 390 L1417 389 1422 433 1375 452Z',
        'M757 615 Q813 528 877 609 L862 637 848 602 Q817 573 784 616 L776 642 747 642Z M772 337 L908 343 916 392 773 380Z M790 744 L931 714 963 777 865 748 791 768Z',
    ];
    const pigments = ['#03e6cf', '#ffab36', '#a6f5ff', '#49a3ff', '#ff7bce', '#ffc045', '#c27eff', '#5ef6f8'];
    const veils = hidden.map(
        (d) => new Path2D('M0 0 H1672 V941 H0Z ' + d + ' M1082 725 L1140 692 1155 717 1131 746 1081 741Z'),
    );

    function pic(key, x, y, w, h) {
        const image = art['lake-' + key],
            k = Math.min(w / image.width, h / image.height);
        c.drawImage(
            image,
            x - (image.width * k) / 2,
            y - (image.height * k) / 2,
            image.width * k,
            image.height * k,
        );
    }
    function stars(x, y, r, energy, col, t, count) {
        if (!energy) return;
        c.save();
        c.globalAlpha = energy;
        for (let i = 0; i < count; i++) {
            const phase = (i * 0.373 + t * 0.39) % 1;
            const x1 = x + Math.sin(i * 351.62 + t * 0.4) * r,
                y1 = y - r * 0.73 * phase + 5 * Math.sin(i);
            c.globalAlpha = energy * Math.sin(phase * Math.PI) * 0.91;
            halo(c, x1, y1, 10, col, 0.76);
            star(c, x1, y1, 4 + (i % 4), '#ffffe4');
        }
        c.restore();
    }
    function lightPier(t, k, going, under) {
        if (!k) return;
        c.save();
        c.globalAlpha *= k;
        const x = under ? 1116 : 1111,
            y = under ? 96 : 766;
        if (!under) {
            for (let j = 0; j < 4; j++) ripple(c, x, y, 88, (t * 0.29 + j * 0.25) % 1, '#fafedd');
        }
        halo(c, x, y, 113, '#00ffe2', 0.45);
        if (going) {
            c.save();
            c.globalCompositeOperation = 'screen';
            c.lineCap = 'round';
            for (let j = 0; j < 6; j++) {
                c.beginPath();
                for (let z = 0; z <= 44; z++) {
                    const u = z / 44,
                        a = t * 1.87 + (j * Math.PI) / 3 + u * 5.2;
                    const r = 94 * (1 - u) + 14 * u;
                    const X = x + Math.cos(a) * r;
                    const Y = y + (under ? -1 : 1) * ((28 + 6 * j) * u - 9) + Math.sin(a) * r * 0.23;
                    if (z === 0) c.moveTo(X, Y);
                    else c.lineTo(X, Y);
                }
                c.strokeStyle = j % 3 ? '#5cfffdb9' : '#fff7b4ee';
                c.lineWidth = 2.3;
                c.stroke();
            }
            c.restore();
            air(c, x, y + 34, 72, 99, t, 20, 5.1, 0.94);
            const Y = under ? 104 : 720;
            glint(c, x, Y, 91, t, '#45e7f7', 1);
            // The clickable scale and arrow are drawn once by the workshop at
            // the editor's pier host, above the water and its moving light.
        }
        c.restore();
    }

    function surface(t, powers, arrivals) {
        paddle(c, 276, 167, 19.65, powers[0] ? t : 0, powers[0]);
        spill(c, 477, 471, 44, 37, t, powers[0], 5);
        spill(c, 418, 319, 41, 43, t, powers[0], 8);
        for (const [i, [x, y]] of [
            [828, 84],
            [864, 82],
            [904, 69],
        ].entries())
            glint(c, x, y, 32, t, '#ffb741', ease(powers[1] * 3 - i), i);
        spill(c, 884, 101, 17, 17, t, powers[1], 0);
        spill(c, 943, 170, 23, 29, t, powers[1], -9);
        school(c, shallows, t, arrivals[2] * 3, 10, 0.74);
        glint(c, 392, 606, 30, t, '#ffd57f', powers[2]);
        spill(c, 278, 794, 51, 51, t, powers[3], -19);
        for (const [j, x] of [275, 304].entries()) {
            const k = ease(powers[3] * 2 - j);
            c.save();
            c.globalAlpha = k;
            c.fillStyle = '#15394e';
            c.fillRect(x - 11, 791 - k * 22, 22, k * 22);
            spill(c, x, 791 - k * 20, 18, k * 21 + 7, t, 1, -1);
            c.restore();
        }
        air(c, 346, 743, 48, 70, t, 12, 4, powers[3]);
        air(c, 1048, 802, 38, 72, t, 10, 5, ease((arrivals[3] - 0.85) * 7));
        const islands = [
            [1567, 204],
            [1535, 288],
            [1456, 336],
            [1427, 324],
            [1493, 341],
            [1483, 376],
        ];
        for (const [n, [x, y]] of islands.entries()) {
            const k = ease(powers[4] * 6 - n);
            glint(c, x, y, n === 2 ? 38 : n < 2 ? 27 : 23, t, '#ff90d4', k, n);
            stars(x, y, 21, k, '#ffb9cf', t, 5);
            if (n < 3) ripple(c, x, y + 42, 42, (t * 0.27 + 0.37 * n) % 1, '#ffdae5');
        }
    }
    function deep(t, powers, arrivals) {
        air(c, 180, 815, 113, 600, t, 32, 8, 0.74);
        air(c, 1491, 765, 94, 519, t, 27, 6, 0.86);
        air(c, 845, 844, 84, 261, t, 26, 6, 0.66);
        for (const [j, x] of [222, 265, 305].entries())
            glint(c, x, 422 - j * 8, 43, t, '#ffbe53', ease(powers[5] * 3 - j), j);
        glint(c, ...bell, 80, t, '#ffca4f', ease(arrivals[5] * 5 - 4));
        glint(c, 1544, 447, 52, t, '#ffe482', ease(arrivals[6] * 4 - 3));
        stars(1541, 442, 44, ease(arrivals[6] * 4 - 3), '#ffc766', t, 10);
        glint(c, 1467, 384, 60, t, '#e1b2ff', powers[6]);
        for (let i = 0; i < 9; i++) {
            const a = t * 0.72 + (i * Math.PI * 2) / 9;
            glint(c, 862 + 62 * Math.cos(a), 769 + 21 * Math.sin(a), 16, t, '#95fffd', powers[7], i);
        }
        glint(c, 868, 714, 85, t, '#73f8ff', powers[7]);
        stars(857, 731, 85, powers[7], '#9de9ff', t, 21);
    }

    return function draw(under, t, awakened, selected, elapsed, pass) {
        pic(under ? 'deep' : 'map', 836, 470.5, 1672, 941);
        c.save();
        c.clip(under ? emptyHeart : surfaceAdditions);
        pic(under ? 'bed' : 'banks', 836, 470.5, 1672, 941);
        c.restore();
        const powers = awakened.map((s, i) => (s ? (i === selected ? ease(elapsed / 0.65) : 1) : 0));
        const arrivals = powers.map((v, i) =>
            !v ? 0 : i === selected ? ease((elapsed - 0.22) / (under ? 2.36 : 3.58)) : 1,
        );
        for (let i = under ? 5 : 0; i < (under ? 8 : 5); i++) {
            if (!arrivals[i]) continue;
            c.save();
            c.clip(veils[i], 'evenodd');
            const lead = i === selected;
            current(
                c,
                routes[i],
                t + i * 0.35,
                arrivals[i],
                pigments[i],
                lead ? 1.12 : 0.91,
                lead ? 0.98 : 0.77,
                under,
                true,
            );
            c.restore();
        }
        if (under) deep(t, powers, arrivals);
        else surface(t, powers, arrivals);
        const progress = Math.min(...arrivals.slice(0, 5));
        const pier = pass
            ? progress
                ? ease((progress - 0.92) * 12.5)
                : 1
            : Math.max(...arrivals.slice(0, 5));
        lightPier(t, under ? 1 : pier, pass, under);
    };
}
