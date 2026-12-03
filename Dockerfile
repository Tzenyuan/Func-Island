# Func Island: one container with the Java backend serving the built React app.

# 1) build the React frontend
FROM node:20-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2) compile the Java backend (plain javac, no build tool)
FROM eclipse-temurin:21-jdk AS java
WORKDIR /build
COPY backend/src ./src
RUN mkdir out && javac -encoding UTF-8 -d out $(find src -name '*.java')

# 3) run
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=java /build/out ./out
COPY --from=web /web/dist ./web
# starting data: only a demo profile; the server builds the demo island on first start
COPY backend/seed ./data
EXPOSE 8787
# ILMUCODE_API_KEY is set in the host's dashboard, never in this file. PORT is set by the host.
CMD ["java", "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", "-Duser.timezone=Asia/Kuala_Lumpur", \
     "-cp", "out", "pulau.Server", "--data", "data", "--web", "web", "--seed-demo"]
