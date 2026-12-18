FROM node:24-alpine AS web
WORKDIR /build
COPY frontend/web public
COPY frontend/src src
RUN mkdir public/src && node --input-type=module -e '\
  import { readFileSync, writeFileSync } from "node:fs"; \
  import { stripTypeScriptTypes } from "node:module"; \
  for (const file of ["api", "contract"]) { \
    const source = readFileSync("src/" + file + ".ts", "utf8"); \
    writeFileSync("public/src/" + file + ".js", stripTypeScriptTypes(source)); \
  }' && sed -i 's|/src/api.ts|/src/api.js|g; s|/src/contract.ts|/src/contract.js|g' public/*.js

# Refresh cached styles, entry points and their module imports together.
RUN version=$(sha256sum public/*.html public/*.css public/*.js public/src/*.js | sha256sum | cut -c1-16) && \
    sed -i -E "s#(\\.(js|css))\"#\\1?v=$version\"#g" public/*.html public/*.js

FROM python:3.12-slim
WORKDIR /app
COPY pyproject.toml README.md ./
COPY backend backend
RUN pip install --no-cache-dir . && mkdir data && chown 10001:10001 data
COPY recordings recordings
COPY --from=web /build/public public
USER 10001:10001
EXPOSE 8000
CMD ["uvicorn", "backend.api.production:app", "--host", "0.0.0.0", "--port", "8000"]
