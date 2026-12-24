<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Brazilian Portuguese strings for local_ivblocks.
 *
 * @package    local_ivblocks
 * @copyright  2026 Anderson Blaine
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

$string['blockscontent'] = 'Editor de blocos';
$string['blocksdescription'] = 'Conteúdo escrito em um editor de blocos: texto, imagens, tabelas, vídeos, sanfonas, revelações e cartões giratórios.';
$string['cachedef_linkpreview'] = 'Limite de prévias de link';
$string['cli_migratebadfilter'] = '--{$a} recebe o id de um módulo de curso ou de um curso: um número inteiro.';
$string['cli_migratebothmodes'] = 'Escolha uma das opções --dry-run e --execute.';
$string['cli_migrateempty'] = 'Interação {$a->id} (módulo de curso {$a->cmid}): nada dos seus {$a->before} blocos sobrevive à conversão; ficou como estava.';
$string['cli_migratefailed'] = 'Interação {$a->id} (módulo de curso {$a->cmid}): FALHOU e ficou como estava: {$a->error}';
$string['cli_migrateheadingdryrun'] = 'Documentos do editor de blocos: simulação, nada é alterado (use --execute para converter)';
$string['cli_migrateheadingexecute'] = 'Documentos do editor de blocos: convertendo';
$string['cli_migratehelp'] = 'Converte todos os documentos Editor.js guardados do tipo de conteúdo editor de blocos para o formato atual.

Isto é opcional: um documento Editor.js guardado é convertido sempre que é lido, e salvo no formato atual na próxima
vez que for editado. Rode este script para converter todos de uma vez. Cada documento passa pela mesma conversão e
pelas mesmas verificações de um salvamento: uma imagem cujo arquivo não está na área da própria interação é
descartada, e os arquivos que o documento convertido não usa mais são apagados. Documentos já convertidos são
pulados, então uma segunda execução não muda nada. Cada documento é convertido sozinho: um que falhe fica como
estava, é relatado, e os outros continuam.

Opções:
  -h, --help      Mostra esta ajuda.
  --dry-run       Relata o que seria convertido e não muda nada.
  --execute       Converte.
  --cmid=ID       Só as interações deste módulo de curso.
  --courseid=ID   Só as interações deste curso.

É obrigatório usar exatamente uma das opções --dry-run e --execute. O código de saída é 1 quando um documento
falhou, e 0 nos outros casos.

Exemplo:
  php local/ivblocks/cli/migrate.php --dry-run --courseid=2';
$string['cli_migratenocontext'] = 'o módulo de curso não tem contexto, então as imagens não podem ser verificadas';
$string['cli_migraterow'] = 'Interação {$a->id} (módulo de curso {$a->cmid}): {$a->before} blocos do Editor.js, {$a->after} blocos depois; imagens mantidas {$a->kept}, descartadas {$a->dropped}; arquivos sem uso apagados {$a->pruned}.';
$string['cli_migratesummary'] = 'Interações lidas: {$a->rows}. Convertidas: {$a->converted}. Já convertidas: {$a->skipped}. Deixadas como estavam: {$a->empty} sem nada a manter, {$a->unreadable} ilegíveis, {$a->failed} com falha. Imagens mantidas: {$a->imageskept}, descartadas: {$a->imagesdropped}. Arquivos sem uso apagados: {$a->pruned}.';
$string['cli_migrateunreadable'] = 'Interação {$a->id} (módulo de curso {$a->cmid}): o conteúdo não é um documento; ficou como estava.';
$string['content'] = 'Conteúdo';
$string['contenterror'] = 'O conteúdo guardado não cabe no editor e por isso não foi aberto. Feche este formulário sem salvar para manter o conteúdo como está.';
$string['ed_accordionaddpanel'] = 'Adicionar painel';
$string['ed_accordionbody'] = 'Conteúdo do painel';
$string['ed_accordionexclusive'] = 'Um painel aberto por vez';
$string['ed_accordionopen'] = 'Aberto ao carregar a página';
$string['ed_accordionpanel'] = 'Painel';
$string['ed_accordiontitle'] = 'Título do painel';
$string['ed_aligncenter'] = 'Centralizar';
$string['ed_alignjustify'] = 'Justificar';
$string['ed_alignleft'] = 'Alinhar à esquerda';
$string['ed_alignright'] = 'Alinhar à direita';
$string['ed_animate'] = 'Animação de entrada';
$string['ed_animatefade'] = 'Esmaecer';
$string['ed_animatenone'] = 'Nenhuma';
$string['ed_animateslideside'] = 'Entrar de lado';
$string['ed_animateslideup'] = 'Subir';
$string['ed_animatezoom'] = 'Zoom';
$string['ed_back'] = 'Verso';
$string['ed_blockgrip'] = 'Arraste para mover ou clique para ver as ações do bloco';
$string['ed_blockmenu'] = 'Ações do bloco';
$string['ed_bookmarkblocked'] = 'Este site não pode ser acessado pelo Moodle.';
$string['ed_bookmarkdescription'] = 'Descrição';
$string['ed_bookmarkfailed'] = 'Não foi possível buscar a prévia. Preencha os campos à mão.';
$string['ed_bookmarkfetch'] = 'Buscar prévia';
$string['ed_bookmarkinvalid'] = 'Use um endereço da web (http ou https).';
$string['ed_bookmarkpublisher'] = 'Site';
$string['ed_bookmarkratelimit'] = 'Muitas prévias em um minuto. Tente de novo em instantes.';
$string['ed_bookmarkthumbremove'] = 'Remover imagem';
$string['ed_bookmarktitle'] = 'Título';
$string['ed_buttonalign'] = 'Alinhamento';
$string['ed_buttonaligncenter'] = 'Centro';
$string['ed_buttonalignleft'] = 'Esquerda';
$string['ed_buttontext'] = 'Texto do botão';
$string['ed_buttontextempty'] = 'Escreva o texto do botão.';
$string['ed_buttonurl'] = 'Link';
$string['ed_calloutemoji'] = 'Emoji';
$string['ed_calloutemojinone'] = 'Sem emoji';
$string['ed_callouttone'] = 'Tom';
$string['ed_callouttonedanger'] = 'Perigo';
$string['ed_callouttoneinfo'] = 'Informação';
$string['ed_callouttoneneutral'] = 'Neutro';
$string['ed_callouttonesuccess'] = 'Sucesso';
$string['ed_callouttonewarning'] = 'Atenção';
$string['ed_convertto'] = 'Transformar em';
$string['ed_delete'] = 'Excluir';
$string['ed_duplicate'] = 'Duplicar';
$string['ed_editorhelp'] = 'Digite / para inserir um bloco. Alt+F10 leva à barra de ferramentas do texto, da imagem ou da tabela selecionada, e Esc volta ao texto. Alt+Seta para cima e Alt+Seta para baixo movem o bloco atual. Ctrl+/ (Cmd+/ no Mac) abre o menu do bloco, com a animação de entrada. Ctrl+K (Cmd+K no Mac) edita um link.';
$string['ed_embedhelp'] = 'Cole um link do YouTube, Vimeo, Google Slides ou Google Docs, H5P.com ou GeoGebra. Um arquivo do Google Slides ou Docs precisa ser publicado na web antes (Arquivo, Compartilhar, Publicar na web).';
$string['ed_embedinvalid'] = 'Este link não é de um serviço compatível.';
$string['ed_embedurl'] = 'Link para incorporar';
$string['ed_emojigrid'] = 'Emoji';
$string['ed_emojihelp'] = 'Seu sistema tem um seletor mais completo: tecla Windows + . (ponto) no Windows, Control + Command + Espaço no Mac.';
$string['ed_filecaption'] = 'Descrição';
$string['ed_filetitle'] = 'Título';
$string['ed_filetoolarge'] = 'O arquivo é maior que {$a}.';
$string['ed_filetype'] = 'Este tipo de arquivo não pode ser adicionado aqui.';
$string['ed_flipcardback'] = 'Verso do cartão';
$string['ed_flipcardfront'] = 'Frente do cartão';
$string['ed_flipcardimage'] = 'Imagem da frente';
$string['ed_formatting'] = 'Formatação';
$string['ed_front'] = 'Frente';
$string['ed_fulltoolbar'] = 'Ações do editor';
$string['ed_galleryadd'] = 'Adicionar imagens';
$string['ed_gallerycaption'] = 'Legenda da galeria';
$string['ed_gallerymoveleft'] = 'Mover para a esquerda';
$string['ed_gallerymoveright'] = 'Mover para a direita';
$string['ed_galleryremove'] = 'Remover imagem';
$string['ed_heading2'] = 'Título 2';
$string['ed_heading3'] = 'Título 3';
$string['ed_heading4'] = 'Título 4';
$string['ed_highlightblue'] = 'Azul';
$string['ed_highlightgreen'] = 'Verde';
$string['ed_highlightgrey'] = 'Cinza';
$string['ed_highlightnone'] = 'Sem destaque';
$string['ed_highlightred'] = 'Vermelho';
$string['ed_highlightyellow'] = 'Amarelo';
$string['ed_imagealt'] = 'Texto alternativo';
$string['ed_imagecaption'] = 'Legenda';
$string['ed_imagepending'] = 'Esta imagem ainda não tem arquivo. Escolha um; uma imagem sem arquivo não é salva.';
$string['ed_imagereplace'] = 'Substituir imagem';
$string['ed_imagestretch'] = 'Esticar imagem';
$string['ed_imageupload'] = 'Enviar uma imagem';
$string['ed_insertbelow'] = 'Inserir um bloco abaixo';
$string['ed_limitblocks'] = 'Um documento tem no máximo {$a} blocos.';
$string['ed_limitcontainer'] = 'Um painel, uma resposta, um aviso, o verso de um cartão, uma citação, um item de lista ou uma célula de tabela tem no máximo {$a} blocos.';
$string['ed_limitflipcards'] = 'Cartões giratórios lado a lado formam uma grade de no máximo {$a} cartões. Coloque outro bloco entre dois cartões para começar uma nova grade.';
$string['ed_limitgallery'] = 'Uma galeria tem no máximo {$a} imagens.';
$string['ed_limitpanels'] = 'Uma sanfona tem no máximo {$a} painéis.';
$string['ed_limittoc'] = 'Um documento tem um único sumário.';
$string['ed_linkadd'] = 'Adicionar um link';
$string['ed_linkinvalid'] = 'Use um endereço da web (http ou https), um link de e-mail (mailto) ou um link relativo.';
$string['ed_linkremove'] = 'Remover link';
$string['ed_linkurl'] = 'Endereço do link';
$string['ed_markdownconvert'] = 'Converter em blocos';
$string['ed_markdownempty'] = 'Não há Markdown para importar: digite ou cole o texto, ou abra um arquivo.';
$string['ed_markdownfileerror'] = 'Não foi possível ler o arquivo como texto.';
$string['ed_markdownfiletoolarge'] = 'O arquivo é maior que {$a}. Importe um documento mais curto, ou cole-o em partes.';
$string['ed_markdownimport'] = 'Importar Markdown';
$string['ed_markdownopen'] = 'Abrir um arquivo Markdown';
$string['ed_markdownplaceholder'] = 'Cole ou digite Markdown aqui';
$string['ed_markdowntext'] = 'Texto em Markdown';
$string['ed_mathfilteroff'] = 'O filtro MathJax está desligado nesta atividade: os alunos verão o código TeX, não a fórmula.';
$string['ed_mathfiltersettings'] = 'Configurações de filtros';
$string['ed_mathhelp'] = 'As fórmulas são desenhadas na página do aluno pelo filtro MathJax do Moodle; a prévia aqui pode não aparecer.';
$string['ed_mathinline'] = 'Fórmula';
$string['ed_mathnopreview'] = 'Sem prévia aqui: a página a desenha com o MathJax.';
$string['ed_mathpreview'] = 'Prévia';
$string['ed_mathtex'] = 'TeX';
$string['ed_mathtoolong'] = 'Uma fórmula tem no máximo {$a} caracteres.';
$string['ed_more'] = 'Mais';
$string['ed_movedown'] = 'Mover para baixo';
$string['ed_moveup'] = 'Mover para cima';
$string['ed_nothingfound'] = 'Nada encontrado';
$string['ed_pasteblocksdropped'] = 'Blocos deixados de fora porque o documento, ou o bloco onde entrariam, está cheio: {$a}.';
$string['ed_pastecolumnsdropped'] = 'Uma tabela comporta no máximo {$a->max} colunas: as últimas {$a->count} colunas ficaram de fora.';
$string['ed_pastefilesforeign'] = 'Arquivos que não puderam ser copiados com o conteúdo colado ficaram de fora: {$a}. Adicione-os de novo pelo menu "/" ou no próprio bloco.';
$string['ed_pasteimagesforeign'] = 'Imagens de outra página vêm sem o arquivo. Imagens encontradas: {$a}; escolha um arquivo para cada uma, ou ela não será salva.';
$string['ed_pasteimagespending'] = 'Imagens não são importadas do Markdown. Imagens encontradas: {$a}; escolha um arquivo para cada uma, ou ela não será salva.';
$string['ed_pasteimagesskipped'] = 'Imagens que não puderam ser copiadas do conteúdo colado: {$a}. Adicione-as pelo menu "/".';
$string['ed_pastelistflattened'] = 'As listas se aninham em no máximo {$a} níveis: os itens mais fundos subiram para o último nível.';
$string['ed_pastelistsplit'] = 'Uma lista comporta no máximo {$a} itens: uma lista maior continua em outra lista.';
$string['ed_pastetablesplit'] = 'Uma tabela comporta no máximo {$a} linhas: uma tabela maior foi dividida em várias, cada uma com sua linha de cabeçalho.';
$string['ed_redo'] = 'Refazer';
$string['ed_revealbody'] = 'Resposta oculta';
$string['ed_reveallabel'] = 'Texto do botão';
$string['ed_revealprompt'] = 'Pergunta ou enunciado (opcional)';
$string['ed_slashdesc_accordion'] = 'Painéis que abrem e fecham';
$string['ed_slashdesc_audio'] = 'Um arquivo de áudio com player';
$string['ed_slashdesc_bookmark'] = 'Um link mostrado como cartão, com título e imagem';
$string['ed_slashdesc_bulletlist'] = 'Uma lista com marcadores';
$string['ed_slashdesc_button'] = 'Um chamado para ação com link';
$string['ed_slashdesc_callout'] = 'Uma caixa em destaque, com tom e emoji';
$string['ed_slashdesc_divider'] = 'Uma linha entre duas partes';
$string['ed_slashdesc_embed'] = 'YouTube, Vimeo, Google Slides e Docs, H5P, GeoGebra';
$string['ed_slashdesc_emoji'] = 'Escolhe um emoji em uma grade';
$string['ed_slashdesc_file'] = 'Um documento para baixar';
$string['ed_slashdesc_flipcard'] = 'Um cartão que vira para mostrar o verso';
$string['ed_slashdesc_gallery'] = 'De duas a nove imagens em linhas';
$string['ed_slashdesc_heading2'] = 'Um título de seção grande';
$string['ed_slashdesc_heading3'] = 'Um título médio';
$string['ed_slashdesc_heading4'] = 'Um título pequeno';
$string['ed_slashdesc_image'] = 'Envia uma imagem do seu computador';
$string['ed_slashdesc_markdown'] = 'Converte texto ou arquivo Markdown em blocos';
$string['ed_slashdesc_math'] = 'Uma fórmula escrita em TeX';
$string['ed_slashdesc_moodleimage'] = 'Escolhe uma imagem dos arquivos do Moodle';
$string['ed_slashdesc_orderedlist'] = 'Uma lista numerada';
$string['ed_slashdesc_paragraph'] = 'Texto simples';
$string['ed_slashdesc_quote'] = 'Destaca um trecho como citação';
$string['ed_slashdesc_reveal'] = 'Uma resposta escondida, mostrada com um clique';
$string['ed_slashdesc_table'] = 'Linhas e colunas';
$string['ed_slashdesc_toc'] = 'Links para os títulos desta página';
$string['ed_slashdesc_video'] = 'Um vídeo com player e legendas';
$string['ed_slashlabel'] = 'Inserir um bloco';
$string['ed_subscript'] = 'Subscrito';
$string['ed_superscript'] = 'Sobrescrito';
$string['ed_tableaddcolumnleft'] = 'Adicionar coluna à esquerda';
$string['ed_tableaddcolumnright'] = 'Adicionar coluna à direita';
$string['ed_tableaddrowabove'] = 'Adicionar linha acima';
$string['ed_tableaddrowbelow'] = 'Adicionar linha abaixo';
$string['ed_tabledelete'] = 'Excluir tabela';
$string['ed_tabledeletecolumn'] = 'Excluir coluna';
$string['ed_tabledeleterow'] = 'Excluir linha';
$string['ed_tableheaderrow'] = 'Linha de cabeçalho';
$string['ed_tablemaxcolumns'] = 'Uma tabela tem no máximo {$a} colunas.';
$string['ed_tablemaxrows'] = 'Uma tabela tem no máximo {$a} linhas.';
$string['ed_tablemerge'] = 'Mesclar células';
$string['ed_tablesplit'] = 'Dividir célula';
$string['ed_textcolour'] = 'Cor do texto';
$string['ed_textcolournone'] = 'Cor padrão';
$string['ed_tocempty'] = 'Os títulos que você adicionar (níveis 2 a 4) aparecem aqui.';
$string['ed_toolaccordion'] = 'Sanfona';
$string['ed_toolaudio'] = 'Áudio';
$string['ed_toolbold'] = 'Negrito';
$string['ed_toolbookmark'] = 'Prévia de link';
$string['ed_toolbutton'] = 'Botão';
$string['ed_tooldelimiter'] = 'Divisor';
$string['ed_toolembed'] = 'Incorporar';
$string['ed_toolemoji'] = 'Emoji';
$string['ed_toolfile'] = 'Arquivo';
$string['ed_toolflipcard'] = 'Cartão giratório';
$string['ed_toolgallery'] = 'Galeria';
$string['ed_toolimage'] = 'Imagem';
$string['ed_toolinlinecode'] = 'Código';
$string['ed_toolitalic'] = 'Itálico';
$string['ed_toollink'] = 'Link';
$string['ed_toolmarker'] = 'Destaque';
$string['ed_toolmath'] = 'Fórmula (TeX)';
$string['ed_toolmoodleimage'] = 'Imagem dos arquivos do Moodle';
$string['ed_toolorderedlist'] = 'Lista numerada';
$string['ed_toolquote'] = 'Citação';
$string['ed_toolreveal'] = 'Revelar';
$string['ed_toolstrike'] = 'Tachado';
$string['ed_tooltable'] = 'Tabela';
$string['ed_tooltext'] = 'Texto';
$string['ed_tooltoc'] = 'Sumário';
$string['ed_toolunderline'] = 'Sublinhado';
$string['ed_toolunorderedlist'] = 'Lista com marcadores';
$string['ed_toolvideo'] = 'Arquivo de vídeo';
$string['ed_toolwarning'] = 'Aviso';
$string['ed_undo'] = 'Desfazer';
$string['ed_videoloop'] = 'Repetir';
$string['ed_videoposter'] = 'Imagem de capa';
$string['ed_videoposterremove'] = 'Remover imagem de capa';
$string['ed_videotrackadd'] = 'Adicionar legenda (.vtt)';
$string['ed_videotracklabel'] = 'Rótulo';
$string['ed_videotracklang'] = 'Idioma';
$string['ed_videotracklanginvalid'] = 'Use um código de idioma, como en ou pt-BR.';
$string['ed_videotrackremove'] = 'Remover legenda';
$string['ed_videotracks'] = 'Legendas';
$string['ed_warningmessage'] = 'Mensagem';
$string['ed_warningtitle'] = 'Título';
$string['emptydocument'] = 'Adicione pelo menos um bloco.';
$string['filesnotkept'] = 'A interação foi salva sem algumas de suas imagens ou arquivos, que não puderam ser mantidos: {$a}. Edite-a e adicione-os de novo.';
$string['fileuploadfailed'] = 'Não foi possível enviar o arquivo: {$a}';
$string['fullscreenenter'] = 'Expandir para tela cheia';
$string['fullscreenexit'] = 'Sair da tela cheia';
$string['galleryopenimage'] = 'Abrir a imagem {$a->n} de {$a->total}';
$string['imagetypeunsupported'] = 'Este site não guarda imagens {$a->type}. Use um destes tipos: {$a->allowed}.';
$string['imageuploadfailed'] = 'Não foi possível enviar a imagem: {$a}';
$string['insertfailed'] = 'O conteúdo não pôde ser inserido aqui.';
$string['nokeptblocks'] = 'Nenhum bloco pôde ser mantido: uma imagem cujo arquivo falta, ou um bloco sem conteúdo, é descartado.';
$string['placeholder'] = 'Digite / para inserir blocos';
$string['pluginname'] = 'Tipo de conteúdo editor de blocos';
$string['privacy:metadata'] = 'O tipo de conteúdo editor de blocos não armazena dados pessoais; os documentos ficam com a interação do Flexbook.';
$string['revealdefaultlabel'] = 'Mostrar resposta';
$string['savewaiting'] = 'Aguardando um arquivo ou uma prévia. A interação é salva quando ele chegar; cancele para não salvar.';
$string['toclabel'] = 'Sumário';
