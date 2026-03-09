import express from "express";
import { createServer as createViteServer } from "vite";
import axios from "axios";
import * as cheerio from "cheerio";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/fda/approved-drugs", async (req, res) => {
    try {
      const fetchDrugs = async (m: string, y: string) => {
        const url = `https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=reportsSearch.process&rptName=1&reportSelectMonth=${m}&reportSelectYear=${y}&nav`;
        const response = await axios.get(url, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
          },
        });
        const $ = cheerio.load(response.data);
        
        const rows: string[] = [];
        $("table tr").each((i, el) => {
          const cols: string[] = [];
          $(el).find("th, td").each((j, col) => {
            const text = $(col).text().trim();
            const href = $(col).find("a").attr("href");
            if (href) {
              cols.push(`${text} (URL: https://www.accessdata.fda.gov/scripts/cder/daf/${href})`);
            } else {
              cols.push(text);
            }
          });
          if (cols.length > 0) {
            rows.push(cols.join(" | "));
          }
        });
        return { url, rows };
      };

      const d = new Date();
      let currentMonth = (d.getMonth() + 1).toString();
      let currentYear = d.getFullYear().toString();

      let { url, rows } = await fetchDrugs(currentMonth, currentYear);

      if (rows.length === 0) {
        d.setMonth(d.getMonth() - 1);
        currentMonth = (d.getMonth() + 1).toString();
        currentYear = d.getFullYear().toString();
        const fallbackData = await fetchDrugs(currentMonth, currentYear);
        url = fallbackData.url;
        rows = fallbackData.rows;
      }

      // Deduplicate rows based on the first column (Drug Name) to reduce payload
      const uniqueRows: string[] = [];
      const seen = new Set();
      for (const row of rows) {
        const firstCol = row.split(' | ')[0];
        if (!seen.has(firstCol)) {
          seen.add(firstCol);
          uniqueRows.push(row);
        }
      }
      
      res.json({ url, data: uniqueRows.slice(0, 15).join("\n") });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/fda/new-patents", async (req, res) => {
    try {
      const url = `https://www.accessdata.fda.gov/scripts/cder/ob/search_patent.cfm?listed=new`;
      const response = await axios.get(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        },
      });
      const $ = cheerio.load(response.data);
      
      const rows: string[] = [];
      $("table tr").each((i, el) => {
        const cols: string[] = [];
        $(el).find("th, td").each((j, col) => {
          const text = $(col).text().trim();
          const href = $(col).find("a").attr("href");
          if (href) {
            cols.push(`${text} (URL: https://www.accessdata.fda.gov/scripts/cder/ob/${href})`);
          } else {
            cols.push(text);
          }
        });
        if (cols.length > 0) {
          rows.push(cols.join(" | "));
        }
      });
      
      res.json({ url, data: rows.slice(0, 15).join("\n") });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/fda/warning-letters", async (req, res) => {
    try {
      const url = `https://www.fda.gov/about-fda/office-inspections-and-investigations/oii-foia-electronic-reading-room`;
      const response = await axios.get(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        },
      });
      const $ = cheerio.load(response.data);
      
      const rows: string[] = [];
      $("table tr").each((i, el) => {
        const cols: string[] = [];
        $(el).find("th, td").each((j, col) => {
          const text = $(col).text().trim();
          const href = $(col).find("a").attr("href");
          if (href) {
            const fullHref = href.startsWith('http') ? href : `https://www.fda.gov${href}`;
            cols.push(`${text} (URL: ${fullHref})`);
          } else {
            cols.push(text);
          }
        });
        if (cols.length > 0) {
          rows.push(cols.join(" | "));
        }
      });

      if (rows.length === 0) {
        // Fallback: extract all links that might be warning letters or 483s
        $("a").each((i, el) => {
          const text = $(el).text().trim();
          const href = $(el).attr("href");
          if (text && href && (href.includes("media") || href.includes("download"))) {
            const fullHref = href.startsWith('http') ? href : `https://www.fda.gov${href}`;
            rows.push(`${text} - ${fullHref}`);
          }
        });
      }
      
      res.json({ url, data: rows.slice(0, 15).join("\n") });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
