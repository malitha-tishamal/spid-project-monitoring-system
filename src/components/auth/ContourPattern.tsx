const CONTOURS = [
  'M 250 190 C 360 130 520 140 660 205',
  'M 250 215 C 370 150 540 160 680 230',
  'M 250 240 C 380 175 560 185 700 255',
  'M 270 265 C 400 200 580 210 720 285',
  'M 290 290 C 420 225 600 235 740 310',
  'M 700 540 C 540 480 390 560 390 665 C 390 770 520 835 700 800',
  'M 740 515 C 550 445 360 550 360 670 C 360 790 520 875 740 830',
  'M 780 490 C 560 410 330 540 330 675 C 330 810 520 915 780 860',
  'M -40 520 C 80 485 150 555 130 635 C 110 715 30 760 -40 745',
  'M -40 565 C 100 525 180 600 160 680 C 140 760 40 805 -40 790',
  'M -40 615 C 120 575 210 650 190 730 C 170 810 60 855 -40 840',
  'M -40 665 C 140 625 240 700 220 780 C 200 860 80 905 -40 890',
];

export function ContourPattern() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 700 900"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
    >
      <g stroke="white" strokeWidth="1" vectorEffect="non-scaling-stroke">
        {CONTOURS.map((path, index) => (
          <path
            key={path}
            d={path}
            strokeOpacity={index % 3 === 0 ? 0.16 : index % 3 === 1 ? 0.1 : 0.07}
          />
        ))}
      </g>
      <g
        stroke="white"
        strokeOpacity="0.11"
        strokeWidth="1"
        strokeDasharray="4 7"
        vectorEffect="non-scaling-stroke"
      >
        <path d="M 470 920 C 430 720 530 570 480 370 C 455 265 505 175 475 60" />
        <path d="M 560 920 C 515 735 615 595 565 400 C 540 295 590 205 560 80" />
      </g>
      <circle cx="612" cy="196" r="2" fill="white" fillOpacity="0.22" />
      <circle cx="128" cy="702" r="2" fill="white" fillOpacity="0.18" />
    </svg>
  );
}
