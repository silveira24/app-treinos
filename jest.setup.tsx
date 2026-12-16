// Configuração global do Jest.

// react-native-reorderable-list depende do runtime nativo do Reanimated/Gesture
// Handler, que não existe no Jest. Nos testes vira uma FlatList comum: os itens
// são desenhados do mesmo jeito e o "arrastar" é simulado chamando `onReorder`
// (ex.: `fireEvent(lista, "reorder", { from, to })`).
jest.mock("react-native-reorderable-list", () => {
  const { FlatList } = jest.requireActual("react-native");
  function ReorderableList({ shouldUpdateActiveItem: _s, ...props }: any) {
    return <FlatList {...props} />;
  }
  function reorderItems<T>(data: T[], from: number, to: number): T[] {
    const nova = [...data];
    const [item] = nova.splice(from, 1);
    nova.splice(to, 0, item);
    return nova;
  }
  return {
    __esModule: true,
    default: ReorderableList,
    reorderItems,
    useReorderableDrag: () => () => {},
    useIsActive: () => false,
  };
});
