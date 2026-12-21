import type { APIRoute } from 'astro';
import fs from 'node:fs';
import path from 'node:path';

export const prerender = false;

const GITHUB_REPO = 'Vinuga530/Powernet-Site';
const HERO_YAML_REL = 'src/content/hero/company.yaml';
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.ogg']);
const ALLOWED_UPLOAD_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif', '.avif', '.mp4', '.webm', '.mov', '.ogg']);
const ALLOWED_UPLOAD_FOLDERS = new Set(['videos/hero', 'videos/events', 'images/hero', 'images/events', 'images/projects', 'images']);

function updateHeroVideoYaml(yamlContent: string, videoPublicPath: string): string {
  const lines = yamlContent.replace(/\r\n/g, '\n').split('\n');
  const filtered: string[] = [];
  let skipIndented = false;

  for (const line of lines) {
    if (/^(backgroundVideo|backgroundVideoUrl)\s*:/.test(line)) {
      skipIndented = true;
      continue;
    }
    if (skipIndented) {
      if (/^[ \t]+/.test(line) || line.trim() === '') {
        continue;
      }
      skipIndented = false;
    }
    filtered.push(line);
  }

  while (filtered.length > 0 && filtered[filtered.length - 1].trim() === '') {
    filtered.pop();
  }
  filtered.push(`backgroundVideo: ${videoPublicPath}`);
  return filtered.join('\n') + '\n';
}

function sanitizeFilename(name: string): string {
  const base = path.basename(name).trim().replace(/\s+/g, '-').replace(/[^a-zA-Z0-9._-]/g, '');
  return base || `upload-${Date.now()}`;
}

// Files that should never be deleted under any circumstance
const PROTECTED_FILES = new Set([
  '.gitkeep',
  'favicon.ico',
  'favicon.svg',
  'site.webmanifest',
  'powernet-logo-coloured.png',
  'apple-touch-icon.png',
]);

function getAllFiles(dirPath: string, arrayOfFiles: string[] = []): string[] {
  if (!fs.existsSync(dirPath)) return arrayOfFiles;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      getAllFiles(fullPath, arrayOfFiles);
    } else {
      arrayOfFiles.push(fullPath);
    }
  }
  return arrayOfFiles;
}

function collectReferencedAssets(srcDir: string): Map<string, string[]> {
  const usageMap = new Map<string, string[]>();
  if (!fs.existsSync(srcDir)) return usageMap;

  const textFiles = getAllFiles(srcDir).filter((file) => {
    const ext = path.extname(file).toLowerCase();
    return ['.yaml', '.yml', '.astro', '.ts', '.js', '.jsx', '.tsx', '.json', '.md', '.mdx', '.css'].includes(ext);
  });

  for (const file of textFiles) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      const relativeFile = path.relative(srcDir, file).replace(/\\/g, '/');

      // Match patterns like /images/... or /videos/...
      const matches = content.match(/["']?(\/?(images|videos)\/[^"'\s\n\r<>]+)/g);
      if (matches) {
        for (const rawMatch of matches) {
          const cleaned = rawMatch.replace(/^['"]/, '').replace(/['",;)]$/, '').trim().replace(/\\/g, '/');
          const withSlash = cleaned.startsWith('/') ? cleaned : '/' + cleaned;
          const withoutSlash = withSlash.slice(1);
          const fileName = path.basename(cleaned).toLowerCase();

          for (const key of [withSlash, withoutSlash]) {
            const existing = usageMap.get(key) || [];
            if (!existing.includes(relativeFile)) existing.push(relativeFile);
            usageMap.set(key, existing);
          }

          // Map by filename only for distinctive, non-generic names
          if (!['image.jpg', 'image.png', 'image.webp', 'image.jpeg', 'icon.svg'].includes(fileName)) {
            const existingByFn = usageMap.get(fileName) || [];
            if (!existingByFn.includes(relativeFile)) existingByFn.push(relativeFile);
            usageMap.set(fileName, existingByFn);
          }
        }
      }

      // Match filenames with media extensions
      const fnMatches = content.match(/[\w\-.]+\.(png|jpe?g|webp|svg|mp4|webm|gif|avif)/gi);
      if (fnMatches) {
        for (const fn of fnMatches) {
          const fnLower = fn.toLowerCase();
          if (['image.jpg', 'image.png', 'image.webp', 'image.jpeg', 'icon.svg'].includes(fnLower)) continue;
          const existing = usageMap.get(fnLower) || [];
          if (!existing.includes(relativeFile)) existing.push(relativeFile);
          usageMap.set(fnLower, existing);
        }
      }
    } catch {
      // Ignore read errors
    }
  }

  return usageMap;
}

export const GET: APIRoute = async ({ request, cookies }) => {
  // ── AUTH GATE ──────────────────────────────────────────────────────────────
  const userToken =
    cookies.get('keystatic-gh-access-token')?.value ||
    request.headers.get('cookie')?.match(/keystatic-gh-access-token=([^;]+)/)?.[1];

  if (!import.meta.env.DEV && !userToken) {
    return new Response(JSON.stringify({ error: 'Unauthorized. Please log in via /keystatic.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'WWW-Authenticate': 'Cookie realm="Keystatic"' },
    });
  }
  // ──────────────────────────────────────────────────────────────────────────

  const rootDir = process.cwd();
  const publicDir = path.join(rootDir, 'public');
  const srcDir = path.join(rootDir, 'src');

  const usageMap = collectReferencedAssets(srcDir);
  let mediaItems: any[] = [];

  const MEDIA_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.svg', '.gif', '.avif', '.mp4', '.webm', '.mov', '.ogg']);

  function determineCategory(relPathSlash: string): string {
    if (relPathSlash.startsWith('/images/events/')) return 'Events';
    if (relPathSlash.startsWith('/videos/events/')) return 'Events';
    if (relPathSlash.startsWith('/images/projects/')) return 'Projects';
    if (relPathSlash.startsWith('/images/hero/') || relPathSlash.startsWith('/videos/hero/')) return 'Hero Media';
    if (relPathSlash.startsWith('/images/icons/')) return 'Icons';
    return 'Site Assets';
  }

  function getDisplayName(relPathSlash: string, fileName: string): string {
    if (relPathSlash.startsWith('/images/projects/')) {
      return relPathSlash.replace('/images/projects/', '');
    }
    return fileName;
  }

  // 1. Try local filesystem first
  let localFilesFound = 0;
  const scanDirs = [path.join(publicDir, 'images'), path.join(publicDir, 'videos')];

  for (const scanDir of scanDirs) {
    if (fs.existsSync(scanDir)) {
      const files = getAllFiles(scanDir);
      for (const filePath of files) {
        const ext = path.extname(filePath).toLowerCase();
        if (!MEDIA_EXTS.has(ext)) continue;

        const fileName = path.basename(filePath);
        if (PROTECTED_FILES.has(fileName.toLowerCase())) continue;

        const relPathSlash = '/' + path.relative(publicDir, filePath).replace(/\\/g, '/');
        const relPathNoSlash = relPathSlash.slice(1);
        const isVideo = ['.mp4', '.webm', '.mov', '.ogg'].includes(ext);

        const usedIn = usageMap.get(relPathSlash) || usageMap.get(relPathNoSlash) || usageMap.get(fileName.toLowerCase()) || [];
        let size = 0;
        try {
          size = fs.statSync(filePath).size;
        } catch {}

        localFilesFound++;
        mediaItems.push({
          name: getDisplayName(relPathSlash, fileName),
          fileName,
          path: relPathSlash,
          category: determineCategory(relPathSlash),
          size,
          isVideo,
          inUse: usedIn.length > 0,
          usedIn,
        });
      }
    }
  }

  // 2. If no local files found (production Vercel lambda), query GitHub Git Tree API
  if (localFilesFound === 0) {
    const ghToken =
      userToken ||
      process.env.KEYSTATIC_GITHUB_TOKEN ||
      process.env.GITHUB_TOKEN ||
      process.env.GH_TOKEN;

    try {
      const ghHeaders: Record<string, string> = {
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Powernet-CMS-MediaManager',
      };
      if (ghToken) {
        ghHeaders['Authorization'] = `Bearer ${ghToken}`;
      }

      const treeRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/git/trees/main?recursive=1`, {
        headers: ghHeaders,
      });

      if (treeRes.ok) {
        const treeData = await treeRes.json();
        const treeItems = treeData.tree || [];

        for (const item of treeItems) {
          if (item.type !== 'blob') continue;
          const ghPath: string = item.path; // e.g. "public/images/projects/..."
          if (!ghPath.startsWith('public/images/') && !ghPath.startsWith('public/videos/')) continue;

          const fileName = path.basename(ghPath);
          const ext = path.extname(fileName).toLowerCase();
          if (!MEDIA_EXTS.has(ext)) continue;
          if (PROTECTED_FILES.has(fileName.toLowerCase())) continue;

          const relPathSlash = '/' + ghPath.replace(/^public\//, '');
          const isVideo = ['.mp4', '.webm', '.mov', '.ogg'].includes(ext);
          const usedIn = usageMap.get(relPathSlash) || usageMap.get(fileName.toLowerCase()) || [];

          mediaItems.push({
            name: getDisplayName(relPathSlash, fileName),
            fileName,
            path: relPathSlash,
            category: determineCategory(relPathSlash),
            size: item.size || 0,
            isVideo,
            inUse: usedIn.length > 0,
            usedIn,
          });
        }
      }
    } catch (err) {
      console.error('Error fetching GitHub tree:', err);
    }
  }

  return new Response(
    JSON.stringify({
      files: mediaItems,
      totalCount: mediaItems.length,
      unusedCount: mediaItems.filter((m) => !m.inUse).length,
      isDev: import.meta.env.DEV,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    }
  );
};

export const POST: APIRoute = async ({ request, cookies }) => {
  // ── CSRF & ORIGIN CHECK ──────────────────────────────────────────────────
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return new Response(JSON.stringify({ error: 'Cross-origin deletion forbidden.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      const originHost = new URL(origin).host;
      const requestHost = new URL(request.url).host;
      if (originHost !== requestHost) {
        return new Response(JSON.stringify({ error: 'Origin mismatch forbidden.' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid origin header.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  // ── AUTH GATE ──────────────────────────────────────────────────────────────
  const isDev = import.meta.env.DEV;
  const userToken =
    cookies.get('keystatic-gh-access-token')?.value ||
    request.headers.get('cookie')?.match(/keystatic-gh-access-token=([^;]+)/)?.[1];

  if (!isDev && !userToken) {
    return new Response(JSON.stringify({ error: 'Unauthorized. Please log in via /keystatic first.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'WWW-Authenticate': 'Cookie realm="Keystatic"' },
    });
  }

  const ghToken = userToken || process.env.KEYSTATIC_GITHUB_TOKEN || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  // ──────────────────────────────────────────────────────────────────────────

  try {
    const contentType = request.headers.get('content-type') || '';
    const rootDir = process.cwd();
    const publicDir = path.join(rootDir, 'public');

    // ── LOCAL DEV MULTIPART UPLOAD ──────────────────────────────────────────
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      const folderRaw = String(formData.get('folder') || 'videos/hero').replace(/^\/+|\/+$/g, '');
      const customName = String(formData.get('fileName') || '').trim();
      const setAsHero = String(formData.get('setAsHero') || 'false') === 'true';

      if (!(file instanceof File) || file.size === 0) {
        return new Response(JSON.stringify({ error: 'No file selected.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (!ALLOWED_UPLOAD_FOLDERS.has(folderRaw)) {
        return new Response(JSON.stringify({ error: 'Invalid upload destination folder.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const safeName = sanitizeFilename(customName || file.name);
      const ext = path.extname(safeName).toLowerCase();
      if (!ALLOWED_UPLOAD_EXTS.has(ext)) {
        return new Response(JSON.stringify({ error: `Unsupported file type: ${ext || 'unknown'}` }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const publicPath = `/${folderRaw}/${safeName}`;
      const isVideo = VIDEO_EXTS.has(ext);

      if (isDev) {
        const targetDir = path.resolve(publicDir, folderRaw);
        const targetFile = path.resolve(targetDir, safeName);
        if (!targetFile.startsWith(publicDir)) {
          return new Response(JSON.stringify({ error: 'Invalid file path.' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        fs.mkdirSync(targetDir, { recursive: true });
        const buffer = Buffer.from(await file.arrayBuffer());
        fs.writeFileSync(targetFile, buffer);

        if (setAsHero && isVideo) {
          const heroYamlPath = path.join(rootDir, HERO_YAML_REL);
          const currentYaml = fs.existsSync(heroYamlPath) ? fs.readFileSync(heroYamlPath, 'utf-8') : '';
          fs.writeFileSync(heroYamlPath, updateHeroVideoYaml(currentYaml, publicPath), 'utf-8');
        }

        return new Response(
          JSON.stringify({ success: true, path: publicPath, fileName: safeName, size: file.size, isVideo, setAsHero: setAsHero && isVideo }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'In production, uploads stream directly to GitHub to bypass Vercel body limits.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = await request.json();

    // ── SET HERO BACKGROUND VIDEO ───────────────────────────────────────────
    if (body?.action === 'set-hero-video') {
      const rawPath = String(body.path || '').trim();
      const normalized = '/' + path.posix.normalize(rawPath).replace(/^\/+/, '');
      const ext = path.posix.extname(normalized).toLowerCase();

      if (!normalized.startsWith('/videos/') || normalized.includes('..') || !VIDEO_EXTS.has(ext)) {
        return new Response(JSON.stringify({ error: 'Invalid video path. Select a video inside /videos/.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (isDev) {
        const heroYamlPath = path.join(rootDir, HERO_YAML_REL);
        const diskVideoPath = path.resolve(publicDir, normalized.slice(1));
        if (!fs.existsSync(diskVideoPath)) {
          return new Response(JSON.stringify({ error: `Video not found at ${normalized}` }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        const currentYaml = fs.existsSync(heroYamlPath) ? fs.readFileSync(heroYamlPath, 'utf-8') : '';
        fs.writeFileSync(heroYamlPath, updateHeroVideoYaml(currentYaml, normalized), 'utf-8');

        return new Response(JSON.stringify({ success: true, path: normalized }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (!ghToken) {
        return new Response(JSON.stringify({ error: 'Not authenticated with GitHub. Log into /keystatic first.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const ghHeaders = {
        'Authorization': `Bearer ${ghToken}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Powernet-CMS-MediaManager',
      };

      const getRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${HERO_YAML_REL}?ref=main`, {
        headers: ghHeaders,
      });
      if (!getRes.ok) {
        const errData = await getRes.json().catch(() => ({}));
        return new Response(JSON.stringify({ error: errData.message || 'Failed to read hero config on GitHub.' }), {
          status: getRes.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const fileData = await getRes.json();
      const decodedYaml = Buffer.from(fileData.content || '', 'base64').toString('utf-8');
      const updatedYaml = updateHeroVideoYaml(decodedYaml, normalized);

      const putRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${HERO_YAML_REL}`, {
        method: 'PUT',
        headers: ghHeaders,
        body: JSON.stringify({
          message: `chore(hero): set background video to ${path.posix.basename(normalized)}`,
          content: Buffer.from(updatedYaml, 'utf-8').toString('base64'),
          sha: fileData.sha,
          branch: 'main',
        }),
      });

      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        return new Response(JSON.stringify({ error: errData.message || 'Failed to update hero config on GitHub.' }), {
          status: putRes.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ success: true, path: normalized }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const { paths = [] } = body;

    if (!Array.isArray(paths) || paths.length === 0) {
      return new Response(JSON.stringify({ error: 'No file paths provided to delete.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const deleted: string[] = [];
    const errors: string[] = [];

    for (const relPath of paths) {
      if (typeof relPath !== 'string') continue;

      // Normalize and sanitize path to prevent traversal
      const cleanRel = path.normalize(relPath).replace(/^[\\\/]+/, '');
      const fullPath = path.resolve(publicDir, cleanRel);
      const fileName = path.basename(fullPath);

      // Verify that target path resides strictly inside public/images or public/videos
      const relFromPublic = path.relative(publicDir, fullPath).replace(/\\/g, '/');
      const isInsideAllowed = !relFromPublic.startsWith('..') && (
        relFromPublic.startsWith('images/') || relFromPublic.startsWith('videos/')
      );

      if (!isInsideAllowed) {
        errors.push(`Forbidden: Out-of-bounds or invalid asset path: ${relPath}`);
        continue;
      }

      if (PROTECTED_FILES.has(fileName.toLowerCase())) {
        errors.push(`Cannot delete protected file: ${fileName}`);
        continue;
      }

      if (isDev) {
        // Local mode: delete directly from disk
        if (fs.existsSync(fullPath)) {
          try {
            fs.unlinkSync(fullPath);
            deleted.push(relPath);

            // Clean empty parent folder if inside projects/
            const parentDir = path.dirname(fullPath);
            if (parentDir !== publicDir && fs.existsSync(parentDir)) {
              const rem = fs.readdirSync(parentDir);
              if (rem.length === 0) {
                try {
                  fs.rmdirSync(parentDir);
                } catch {}
              }
            }
          } catch (err: any) {
            errors.push(`Failed to delete local file ${fileName}: ${err.message}`);
          }
        } else {
          // If file not on disk locally, still mark as deleted
          deleted.push(relPath);
        }
      } else {
        // Production mode on Vercel: Delete via GitHub API directly on the repository
        if (!ghToken) {
          errors.push(`Not authenticated with GitHub. Please log into Keystatic at /keystatic first.`);
          continue;
        }

        try {
          const ghPath = `public/${relFromPublic}`;

          // 1. Get file SHA from GitHub
          const getRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${ghPath}?ref=main`, {
            headers: {
              'Authorization': `Bearer ${ghToken}`,
              'Accept': 'application/vnd.github+json',
              'User-Agent': 'Powernet-CMS-Cleanup',
            },
          });

          if (!getRes.ok) {
            // Check if already deleted
            if (getRes.status === 404) {
              deleted.push(relPath);
              continue;
            }
            const errData = await getRes.json().catch(() => ({}));
            errors.push(`Could not find ${cleanRel} on GitHub (${errData.message || getRes.statusText})`);
            continue;
          }

          const fileData = await getRes.json();
          const sha = fileData.sha;

          // 2. Delete file via GitHub Contents API
          const delRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${ghPath}`, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${ghToken}`,
              'Accept': 'application/vnd.github+json',
              'User-Agent': 'Powernet-CMS-Cleanup',
            },
            body: JSON.stringify({
              message: `chore(media): delete ${fileName} via CMS Media Manager`,
              sha: sha,
              branch: 'main',
            }),
          });

          if (delRes.ok) {
            deleted.push(relPath);
          } else {
            const errData = await delRes.json().catch(() => ({}));
            errors.push(`GitHub delete failed for ${fileName}: ${errData.message || delRes.statusText}`);
          }
        } catch (err: any) {
          errors.push(`Error deleting ${fileName} via GitHub API: ${err.message}`);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: errors.length === 0,
        deleted,
        errors,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
