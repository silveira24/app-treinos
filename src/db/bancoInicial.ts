/**
 * Banco pré-carregado opcional, usado uma única vez para levar os dados do Expo Go
 * para o app instalado. Quando existe, o expo-sqlite copia este arquivo na primeira
 * abertura (só se o aparelho ainda não tiver o treinos.db) e depois o ignora.
 *
 * O arquivo fica fora do git (tem dados pessoais) e entra só no upload do EAS Build
 * (ver .easignore). Sem ele, o `require` falha e o app abre o banco normalmente.
 * O Metro trata `require` dentro de try/catch como dependência opcional.
 */
let assetId: number | undefined;
try {
  assetId = require("../../assets/db/treinos-inicial.db");
} catch {
  assetId = undefined;
}

export const BANCO_INICIAL_ASSET_ID = assetId;
