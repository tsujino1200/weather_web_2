import { useEffect, useState } from "react";

//不快指数計算
function calcDI(tempC, rh) {
  if (typeof tempC !== "number" || typeof rh !== "number") {
    return null;
  } else {
    return 0.81 * tempC + 0.01 * rh * (0.99 * tempC - 14.3) + 46.3;
  }
}

function getDIMessage(di) {
  if (di == null) {
    return "—";
  } else if (di < 55) {
    return "寒い";
  } else if (di < 60) {
    return "肌寒い";
  } else if (di < 65) {
    return "何も感じない";
  } else if (di < 70) {
    return "快適";
  } else if (di < 75) {
    return "暑くはない";
  } else if (di < 80) {
    return "やや暑い";
  } else if (di < 85) {
    return "暑い";
  } else {
    return "非常に暑い";
  }
}


//天気アイコン表示
function getWeatherIconInfo(code) {
  if (code === 0 || code === 1 || code === 2) {
    return { label: "晴れ", file: "1_hare.png" };

  } else if (code === 3) {
    return { label: "くもり", file: "2_kumori.png" };

  } else if (code === 45 || code === 48) {
    return { label: "霧", file: "3_kiri.png" };

  } else if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82)
  ) {
    return { label: "雨", file: "4_ame.png" };

  } else if (
    (code >= 71 && code <= 77) ||
    (code >= 85 && code <= 86)
  ) {
    return { label: "雪", file: "5_yuki.png" };

  } else if (code >= 95 && code <= 99) {
    return { label: "雷", file: "6_kaminari.png" };

  } else {
    return { label: "未対応", file: "99_noicon.png" };
  }
}


//API
//ブラウザAPI（位置情報取得）
function getCurrentPositionPromise() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject);
  });
}

//サードパーティWebAPI（気象情報取得）
async function fetchCurrentWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    hourly: "temperature_2m,relative_humidity_2m,weather_code",
    forecast_hours: "2",
    timezone: "auto",
  });
  const res = await fetch(
    "https://api.open-meteo.com/v1/forecast?" + params.toString()
  );

  if (!res.ok) {
    throw new Error("天気の取得に失敗しました");
  } else {
    return res.json();
  }
}


//地域指定
function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

//クリック地点を緯度経度に変換
function wrapLonTo180(lon) {
  return ((lon + 180) % 360 + 360) % 360 - 180;
}
function equirectPixelToLatLon(nx, ny) {
  const lat = 90 - ny * 180;

  const lonRaw = -30 + nx * 360;
  const lon = wrapLonTo180(lonRaw);

  return { lat: clamp(lat, -90, 90), lon };
}

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const [coords, setCoords] = useState(null);
  const [marker, setMarker] = useState(null);

  async function load(lat, lon) {
    try {
      setError(null);
      const json = await fetchCurrentWeather(lat, lon);
      setData(json);
    } catch (e) {
      setError(String(e.message));
    }
  }

  //初回挙動
  useEffect(() => {
    getCurrentPositionPromise()
      .then(pos => load(pos.coords.latitude, pos.coords.longitude))
      .catch(e => setError(String(e.message)));
  }, []);

  //地図クリック
  function onMapClick(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;


    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
    const { lat, lon } = equirectPixelToLatLon(nx, ny);
    
    setCoords({ lat, lon });
    setMarker({ nx, ny });
    load(lat, lon);
  }

  //抽出
  const h = data?.hourly;
  const temp = h?.temperature_2m?.[1];
  const rh = h?.relative_humidity_2m?.[1];
  const code = h?.weather_code?.[1];

  const weather = typeof code === "number" ? getWeatherIconInfo(code) : null;
  const di = calcDI(temp, rh);

  //ページ表示
  return (
    <div className="container">
      <h1>1時間後の天気と不快指数</h1>

      <div className="panel">
        <div className="buttons">
          <button
            onClick={() =>
              getCurrentPositionPromise()
                .then(p => {
                  const lat = p.coords.latitude;
                  const lon = p.coords.longitude;
                  setCoords({ lat, lon });
                  setMarker(null);      // ←マーカー消す
                  load(lat, lon);
                })
                .catch(e => setError(String(e.message)))
            }
          >
            現在地
          </button>

        </div>

        <div className="mapHint">
          {coords && (
            <>
              緯度:{coords.lat.toFixed(2)} , 経度:{coords.lon.toFixed(2)}
              <br />
            </>
          )}
          クリックした位置の気候も確認できます
        </div>

        <div className="mapWrap" onClick={onMapClick}>
          <img src="/world_map.png" />
          {marker && (
            <div
              className="mapMarker"
              style={{ left: `${marker.nx * 100}%`, top: `${marker.ny * 100}%` }}
            />
          )}
        </div>

        <div className="dialog">
          <div className="weatherIcon">
            {weather && (
              <>
                <img src={`/icon/${weather.file}`} alt={weather.label} />
                <div className="weatherLabel">{weather.label}</div>
              </>
            )}
          </div>

          <div className="diText">
            {getDIMessage(di)}
          </div>

          <div className="subInfo">
            気温：{typeof temp === "number" ? temp.toFixed(1) + " ℃" : "—"}<br />
            湿度：{typeof rh === "number" ? rh + " %" : "—"}
          </div>
        </div>

        {error && (
          <div className="error">
            <b>エラー</b>{"\n"}
            {error}
          </div>
        )}
      </div>
    </div>
  );
}

