import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  // Prisma CLI(migrate/introspect)는 Supavisor 풀러를 거치지 않는 direct 연결을 써야 한다.
  datasource: {
    url: env("DIRECT_URL"),
  },
});
