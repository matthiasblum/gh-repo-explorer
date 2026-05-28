import { Suspense } from "react";

import { RepoExplorer } from "./RepoExplorer";
import { Loading } from "./components/states/Loading";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <RepoExplorer />
    </Suspense>
  );
}
