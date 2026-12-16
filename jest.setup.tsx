// Configuração global do Jest.

// react-native-draggable-flatlist depende do runtime nativo do Reanimated/Gesture
// Handler, que não existe no Jest. Nos testes vira uma FlatList comum: os itens
// são desenhados do mesmo jeito e o "arrastar" é simulado chamando `onDragEnd`
// (ex.: `fireEvent(lista, "dragEnd", { data, from, to })`).
jest.mock("react-native-draggable-flatlist", () => {
  const { FlatList } = jest.requireActual("react-native");
  function DraggableFlatList({ renderItem, containerStyle: _c, ...props }: any) {
    return (
      <FlatList
        testID="lista-arrastavel"
        {...props}
        renderItem={({ item, index }: { item: unknown; index: number }) =>
          renderItem({ item, getIndex: () => index, drag: () => {}, isActive: false })
        }
      />
    );
  }
  return {
    __esModule: true,
    default: DraggableFlatList,
    ScaleDecorator: ({ children }: { children: unknown }) => children,
  };
});
