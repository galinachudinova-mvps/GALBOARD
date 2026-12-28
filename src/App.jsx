import { Workspace } from "./components/Workspace";
import { useGalboard } from "./hooks/useGalboard";

export default function App() {
  const galboard = useGalboard();

  return <Workspace {...galboard} />;
}
