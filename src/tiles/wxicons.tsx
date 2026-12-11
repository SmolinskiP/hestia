// Line icons for weather conditions, drawn in currentColor so every theme colours them its own way.
const CLOUD = "M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.6 4.2 4.2 0 0 0 7 18z";
const SMALL_CLOUD = "M6 15h9a3.3 3.3 0 0 0 .5-6.55 4.6 4.6 0 0 0-8.8-1.15A3.5 3.5 0 0 0 6 15z";

function Sun({ cx = 12, cy = 12, r = 4 }: { cx?: number; cy?: number; r?: number }) {
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return `M${(cx + Math.cos(a) * (r + 2)).toFixed(2)},${(cy + Math.sin(a) * (r + 2)).toFixed(2)}L${(cx + Math.cos(a) * (r + 4)).toFixed(2)},${(cy + Math.sin(a) * (r + 4)).toFixed(2)}`;
  }).join("");
  return (
    <>
      <circle cx={cx} cy={cy} r={r} />
      <path d={rays} />
    </>
  );
}

const MOON = "M15.5 4.5a7.5 7.5 0 1 0 4 13.2A6.5 6.5 0 0 1 15.5 4.5z";

export function WxIcon({ condition, class: cls }: { condition: string; class?: string }) {
  let body;
  switch (condition) {
    case "sunny":
      body = <Sun />;
      break;
    case "clear-night":
      body = <path d={MOON} />;
      break;
    case "partlycloudy":
      body = (
        <>
          <Sun cx={9} cy={8} r={3} />
          <path d="M9 20h9a3.5 3.5 0 0 0 .4-6.97A4.8 4.8 0 0 0 9.2 12 3.6 3.6 0 0 0 9 20z" />
        </>
      );
      break;
    case "fog":
      body = <path d="M4 9h16M3 13h18M5 17h14" />;
      break;
    case "windy":
    case "windy-variant":
      body = <path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7" />;
      break;
    case "rainy":
    case "pouring":
      body = (
        <>
          <path d={SMALL_CLOUD} />
          <path d={condition === "pouring" ? "M8 17l-1.5 4M12 17l-1.5 4M16 17l-1.5 4M10 17.5l-1 2.5M14 17.5l-1 2.5" : "M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"} />
        </>
      );
      break;
    case "snowy":
    case "snowy-rainy":
    case "hail":
      body = (
        <>
          <path d={SMALL_CLOUD} />
          {condition === "snowy-rainy" ? <path d="M8.5 17.5l-1 3M15.5 17.5l-1 3" /> : null}
          {[8, 12, 16].filter((_, i) => condition !== "snowy-rainy" || i === 1).map(x => (
            <circle key={x} cx={x} cy={condition === "hail" ? 19 : 19.5} r={condition === "hail" ? 1.1 : 0.9} class="wx-fill" />
          ))}
        </>
      );
      break;
    case "lightning":
    case "lightning-rainy":
      body = (
        <>
          <path d={SMALL_CLOUD} />
          <path d="M12.5 15l-2 3.5h3l-2 3.5" />
        </>
      );
      break;
    default:
      body = <path d={CLOUD} />;
  }
  return (
    <svg class={"wx-icon" + (cls ? " " + cls : "")} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {body}
    </svg>
  );
}
