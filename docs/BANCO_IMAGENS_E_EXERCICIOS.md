# Banco de imagens e exercícios

## Onde trabalhar
Na Vercel, abra `/banco`. Larissa e `talitafpublicitaria@gmail.com` têm permissão para editar o banco compartilhado. Elas não recebem acesso às atividades privadas de outras contas nem às antigas chaves de IA. A conexão de IA foi retirada da interface e o endpoint foi desativado; o scheduler de geração de IA foi desligado.

## Enviar muitas imagens
1. Abra **Banco de imagens** e selecione vários arquivos PNG/JPG.
2. O sistema envia três arquivos de cada vez, mostra a fila e permite pausar os novos envios ou continuar os pendentes.
3. Cada imagem pode ter até 25 MB e 12 milhões de pixels. A montagem de um pedido limita o conjunto de imagens únicas a 16 MB e 20 milhões de pixels; conjuntos maiores precisam de menos folhas ou cópias otimizadas. Não há limite de quantidade imposto pelo cadastro, mas o espaço total depende do armazenamento disponível no projeto.
4. Arquivos iguais são identificados por SHA-256 e reutilizados. Não é necessário reenviar a mesma imagem para outro exercício.
5. Se fechar a página durante um lote, selecione os arquivos novamente: os que já foram concluídos serão reconhecidos. Arquivos pendentes precisam concluir envio e validação.
6. O painel informa quantidade e MB ocupados pelas imagens finalizadas. Os arquivos ficam em armazenamento privado. A pasta do Drive pode ser usada como fonte de trabalho, mas não é sincronizada automaticamente.

## Cadastrar os exercícios
Selecione **Usar em um exercício** na imagem. Preencha ano, matéria, habilidade BNCC conferida, assunto, dificuldade, título, contexto, perguntas, respostas comentadas e guia da mãe. O sistema confere se o conteúdo cabe em uma folha A4. Cada pergunta pode reservar de uma a cinco linhas de resposta. Respostas abertas precisam de critérios de correção.

Salvar rascunho mantém o conteúdo fora do catálogo das clientes. Marcar a conferência e publicar libera o exercício. Qualquer alteração no formulário exige nova confirmação para publicar. O sistema verifica estrutura e espaço, mas a correção pedagógica e as respostas devem ser revisadas pela colaboradora antes da publicação.

## Montagem para a cliente
A cliente escolhe ano, matéria, um assunto disponível, dificuldade e uma, três ou cinco folhas. O sistema usa exercícios publicados e prioriza os menos utilizados naquela conta. Nunca duplica um exercício dentro do mesmo pedido. Se faltarem folhas na seleção, informa a indisponibilidade em vez de inventar conteúdo.

A montagem usa os textos e a ilustração cadastrados, sem API de IA: PDF da criança, gabarito comentado, guia da mãe e folha separada para cálculos em Matemática. A prévia SVG e o PDF usam as mesmas posições e proporções. A ilustração é incorporada com proporção preservada. O gabarito não aparece na folha da criança.

O histórico guarda os arquivos e a versão dos textos selecionados. Editar o banco depois não altera PDFs anteriores. Downloads são privados e assinados por cinco minutos. A revisão manual do banco é identificada separadamente da antiga revisão automática de IA.

## Acesso da colaboradora
A conta da Talita tem edição do banco, não propriedade do projeto. A emissão de um link temporário de entrada para uma colaboradora previamente autorizada fica restrita à Larissa. O link tem uso único e dura 30 minutos; a sessão normal fica no navegador depois da entrada. Isso permite o primeiro acesso enquanto o envio de e-mail ainda depende da configuração de SMTP.

## Verificação
Compilação, TypeScript das funções, testes de PDF A4, prévia, proporção, transbordamento, proteção das respostas, rejeição de conteúdo incompleto e testes SQL transacionais de seleção, falta de itens, idempotência, reserva exclusiva e isolamento. Os dados fictícios SQL foram revertidos; nenhuma atividade fictícia foi publicada no catálogo. O banco de produção começa vazio e aguarda o material das colaboradoras.
