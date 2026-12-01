import type { Env } from "../env";
import { cached, key } from "../cache";
import { failover, fetchJson, type FailoverResult } from "../router";

export interface Asset {
  url: string;
  thumb?: string;
  width?: number;
  height?: number;
  credit: string;
  license: string;
  provider: string;
  source_page?: string;
  kind: "photo" | "video" | "audio";
}

const CACHE_TTL = 86_400;

export async function searchPhotos(env: Env, query: string, max: number = 5): Promise<FailoverResult<Asset[]>> {
  return failover<Asset[]>([
    {
      name: "pexels",
      available: !!env.PEXELS_API_KEY,
      run: () => cached(env, key("pexels-photo", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://api.pexels.com/v1/search?per_page=${max}&orientation=landscape&query=${encodeURIComponent(query)}`,
          { headers: { Authorization: env.PEXELS_API_KEY! } }
        );
        return (data.photos ?? []).map((p: any): Asset => ({
          url: p.src?.original ?? p.src?.large2x ?? p.src?.large,
          thumb: p.src?.medium,
          width: p.width, height: p.height,
          credit: `${p.photographer} / Pexels`,
          license: "Pexels License",
          provider: "pexels",
          source_page: p.url,
          kind: "photo",
        }));
      }),
    },
    {
      name: "pixabay",
      available: !!env.PIXABAY_API_KEY,
      run: () => cached(env, key("pixabay-photo", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://pixabay.com/api/?key=${env.PIXABAY_API_KEY}&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&per_page=${Math.max(3, Math.min(max, 200))}&safesearch=true`
        );
        return (data.hits ?? []).map((p: any): Asset => ({
          url: p.largeImageURL ?? p.webformatURL,
          thumb: p.previewURL,
          width: p.imageWidth, height: p.imageHeight,
          credit: `${p.user} / Pixabay`,
          license: "Pixabay Content License",
          provider: "pixabay",
          source_page: p.pageURL,
          kind: "photo",
        }));
      }),
    },
    {
      name: "unsplash",
      available: !!env.UNSPLASH_ACCESS_KEY,
      run: () => cached(env, key("unsplash-photo", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${max}&orientation=landscape`,
          { headers: { Authorization: `Client-ID ${env.UNSPLASH_ACCESS_KEY}` } }
        );
        return (data.results ?? []).map((p: any): Asset => ({
          url: p.urls?.full ?? p.urls?.regular,
          thumb: p.urls?.small,
          width: p.width, height: p.height,
          credit: `${p.user?.name ?? "Photographer"} / Unsplash`,
          license: "Unsplash License",
          provider: "unsplash",
          source_page: p.links?.html,
          kind: "photo",
        }));
      }),
    },
    {
      name: "wikimedia",
      available: true,
      run: () => cached(env, key("wikimedia-photo", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=${max}&gsrsearch=${encodeURIComponent(query)}&prop=imageinfo&iiprop=url|size|extmetadata&format=json&origin=*`,
          { headers: { "User-Agent": "free-video-maker/0.1 (github.com/free-video-maker)" } }
        );
        const pages = data.query?.pages ?? {};
        return Object.values(pages).flatMap((pg: any): Asset[] => {
          const ii = pg.imageinfo?.[0];
          if (!ii?.url) return [];
          const em = ii.extmetadata ?? {};
          return [{
            url: ii.url,
            thumb: ii.thumburl,
            width: ii.width, height: ii.height,
            credit: em.Artist?.value?.replace(/<[^>]+>/g, "") ?? "Wikimedia Commons",
            license: em.LicenseShortName?.value ?? "varies — see file page",
            provider: "wikimedia",
            source_page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(pg.title)}`,
            kind: "photo",
          }];
        });
      }),
    },
    {
      name: "nasa",
      available: true,
      run: () => cached(env, key("nasa-photo", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image`
        );
        return ((data.collection?.items ?? []).slice(0, max)).map((it: any): Asset => ({
          url: it.links?.[0]?.href,
          thumb: it.links?.[0]?.href,
          credit: `${it.data?.[0]?.center ?? "NASA"}`,
          license: "NASA — mostly public domain (astronaut likeness may need release)",
          provider: "nasa",
          source_page: it.data?.[0]?.nasa_id ? `https://images.nasa.gov/details/${it.data[0].nasa_id}` : undefined,
          kind: "photo",
        }));
      }),
    },
    {
      name: "loc",
      available: true,
      run: () => cached(env, key("loc-photo", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://www.loc.gov/photos/?q=${encodeURIComponent(query)}&fo=json&c=${max}`
        );
        return (data.results ?? []).map((r: any): Asset => ({
          url: r.image_url?.[r.image_url.length - 1] ?? r.image_url?.[0],
          thumb: r.image_url?.[0],
          credit: r.item?.creator_name?.join(", ") ?? "Library of Congress",
          license: r.rights ?? "see item rights page",
          provider: "loc",
          source_page: r.id,
          kind: "photo",
        })).filter((a: Asset) => a.url);
      }),
    },
  ]);
}

export async function searchVideos(env: Env, query: string, max: number = 5): Promise<FailoverResult<Asset[]>> {
  return failover<Asset[]>([
    {
      name: "pexels",
      available: !!env.PEXELS_API_KEY,
      run: () => cached(env, key("pexels-video", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://api.pexels.com/videos/search?per_page=${max}&orientation=landscape&query=${encodeURIComponent(query)}`,
          { headers: { Authorization: env.PEXELS_API_KEY! } }
        );
        return (data.videos ?? []).map((v: any): Asset => {
          const best = (v.video_files ?? []).filter((f: any) => f.quality === "hd").sort((a: any, b: any) => (b.width ?? 0) - (a.width ?? 0))[0] ?? v.video_files?.[0];
          return {
            url: best?.link,
            thumb: v.image,
            width: best?.width, height: best?.height,
            credit: `${v.user?.name ?? "Pexels user"} / Pexels`,
            license: "Pexels License",
            provider: "pexels",
            source_page: v.url,
            kind: "video",
          };
        }).filter((a: Asset) => a.url);
      }),
    },
    {
      name: "pixabay",
      available: !!env.PIXABAY_API_KEY,
      run: () => cached(env, key("pixabay-video", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://pixabay.com/api/videos/?key=${env.PIXABAY_API_KEY}&q=${encodeURIComponent(query)}&per_page=${Math.max(3, Math.min(max, 200))}`
        );
        return (data.hits ?? []).map((v: any): Asset => ({
          url: v.videos?.large?.url ?? v.videos?.medium?.url,
          thumb: v.videos?.tiny?.thumbnail,
          width: v.videos?.large?.width, height: v.videos?.large?.height,
          credit: `${v.user} / Pixabay`,
          license: "Pixabay Content License",
          provider: "pixabay",
          source_page: v.pageURL,
          kind: "video",
        })).filter((a: Asset) => a.url);
      }),
    },
  ]);
}

export async function searchAudio(env: Env, query: string, max: number = 5): Promise<FailoverResult<Asset[]>> {
  return failover<Asset[]>([
    {
      name: "pixabay-music",
      available: !!env.PIXABAY_API_KEY,
      run: async () => {
        throw new Error("Pixabay Music has no JSON API endpoint — route to the stable Jamendo/Freesound fallback or let the user paste a URL.");
      },
    },
    {
      name: "freesound-cc0",
      available: true,
      run: () => cached(env, key("freesound-cc0", query, max), CACHE_TTL, async () => {
        const data = await fetchJson<any>(
          `https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(query)}&filter=license:"Creative Commons 0"&page_size=${max}&fields=id,name,previews,license,username,url`
        );
        return (data.results ?? []).map((s: any): Asset => ({
          url: s.previews?.["preview-hq-mp3"] ?? s.previews?.["preview-lq-mp3"],
          credit: `${s.username} / Freesound`,
          license: "CC0 (freesound filter applied; verify per-track)",
          provider: "freesound",
          source_page: s.url,
          kind: "audio",
        })).filter((a: Asset) => a.url);
      }),
    },
  ]);
}
