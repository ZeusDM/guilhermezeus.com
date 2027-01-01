const BASE_URL = "https://guilhermezeus.com";

export default class {
  data() {
    return {
      permalink: "/sitemap.xml",
      eleventyExcludeFromCollections: true,
    };
  }

  render(data) {
    const urls = (data.collections.all || [])
      .filter((item) => item.url && !item.data.noindex && item.outputPath?.endsWith(".html"))
      .map((item) => `  <url>\n    <loc>${BASE_URL}${item.url}</loc>\n  </url>`)
      .join("\n");

    return `<?xml version="1.0" encoding="utf-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  }
}
