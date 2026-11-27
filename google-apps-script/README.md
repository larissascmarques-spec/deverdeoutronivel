# Dever de Outro Nível — versão Google

Aplicativo independente em Google Apps Script V8, Drive, Planilhas e Documentos. Não usa IA, API paga, Supabase ou Vercel em tempo de execução. O código anterior continua disponível no restante deste repositório.

**Estado:** código preparado, com testes locais simulados. Ainda precisa de instalação, autorização Google, implantação e teste real de e-mail/PDF/compra. Não é um aplicativo Google publicado só por estar neste repositório.

## Instalação na conta da Larissa

1. Entre em https://script.google.com na conta `larissasc.marques@gmail.com` e crie um projeto independente chamado **Dever de Outro Nível**.
2. Crie os arquivos `Core.gs`, `Code.gs`, `Render.gs`, `Webhook.gs`, `Seed.gs` e `Index.html` e cole os conteúdos desta pasta. Ative a exibição do manifesto nas configurações do projeto e substitua `appsscript.json`.
3. Execute `instalar_` pelo editor e conceda as permissões Google solicitadas. A função verifica a conta proprietária. Não forneça senha ou código de acesso no chat.
4. Confira os links registrados na execução: pasta de ilustrações e planilha do banco. O instalador compartilha apenas esses dois itens com `talitafpublicitaria@gmail.com`. A gestão de clientes, sessões, pedidos e resultados permanece privada.
5. **Implantar → Nova implantação → Aplicativo da Web**. Executar como a proprietária; permitir acesso a qualquer pessoa. O aplicativo exige seu próprio link individual e valida autorização em cada operação. Use a URL terminada em `/exec`, nunca `/dev` ou localhost.
6. Para a primeira entrada, execute no editor uma função temporária privada: `function primeiroAcesso_(){ console.log(adminDirectLink(mint_(DN.owner,'SESSION',5),DN.owner).url); }`. Abra o link individual retornado imediatamente, remova a função temporária e não compartilhe os registros. Depois, a tela de e-mail envia novos links normalmente.
7. Na área administrativa, informe o ID numérico do produto Hotmart. Cadastre a URL privada retornada como webhook para aprovação, conclusão, reembolso e chargeback. A chave está na URL porque `doPost` não expõe o cabeçalho Hottok. Não publique essa URL em página, print ou documento compartilhado.
8. Execute a conferência abaixo antes de mudar o link entregue às compradoras. Para atualizar código depois, publique uma nova versão da mesma implantação.

## Onde a Talita coloca as imagens

Na pasta **Ilustrações - compartilhar com a Talita**, criada pelo instalador. Pode arrastar vários arquivos PNG/JPG de uma vez pelo Drive. Nesta versão os arquivos devem ficar diretamente na pasta, sem subpastas. Não é necessário cadastrar uma imagem por vez.

Depois, na área **Banco de conteúdos**, clique em atualizar índice. Cada chamada verifica até 100 arquivos; a tela executa até cinco chamadas e permite continuar o restante. A contagem e os MB aparecem na área editorial. Não existe promessa de armazenamento ilimitado: os arquivos consomem o espaço disponível da conta Google proprietária. Otimize imagens para impressão e não envie originais enormes desnecessariamente.

Cadastre o exercício com imagem, ano, matéria, assunto, habilidade BNCC, dificuldade, perguntas, respostas, explicações e Guia da Mãe. Marque como revisado para publicar. Alterações manuais na planilha ou na versão da imagem invalidam a aprovação; sincronize e revise novamente. As 21 habilidades iniciais estão em `Seed.gs`; ampliar o banco exige inserir habilidades oficiais e preparar os respectivos conteúdos.

Acesso de edição: Talita recebe link de entrada no próprio e-mail; não recebe a planilha privada nem o histórico das compradoras. O compartilhamento do Drive pode gerar a notificação padrão do Google.

## O que a compradora recebe

Seleciona ano (1º–5º), matéria, assunto, dificuldade e 1, 3 ou 5 folhas conforme a disponibilidade do banco aprovado. A fila monta PDFs separados de atividade, gabarito comentado e Guia da Mãe; matemática inclui folha de cálculo. As imagens mantêm proporção. O conjunto evita repetir exercícios enquanto houver outros elegíveis menos usados. O sistema não inventa conteúdo para preencher um banco vazio.

Links de entrada: 20 minutos e uma utilização. Após entrar, sessão de 30 dias, sempre revalidada contra o acesso ativo. Pedidos e downloads são limitados à própria compradora. PDFs ficam privados no Drive e são baixados pela aplicação autenticada. Não compartilhe a pasta de resultados.

## Conferência antes de vender

- Enviar um lote real de ilustrações, sincronizar e publicar pelo menos um exercício completo de cada seleção que será oferecida.
- Entrar como Larissa e Talita pelo e-mail; confirmar que a Talita não vê gestão privada.
- Gerar e abrir os PDFs reais em A4, conferir que não há cortes, páginas extras ou respostas na atividade da criança. O cálculo de espaço do código é preventivo e não substitui inspeção do PDF real.
- Testar em celular e em computador; baixar e imprimir uma atividade, um gabarito e um guia.
- Testar compra de verdade/controlada, recebimento do link e liberação; depois reembolso, revogação e tentativa de abrir pedido de outra pessoa.
- Verificar as execuções do gatilho e as cotas Google da conta. O Apps Script retorna erros de webhook no JSON; não consegue escolher status HTTP de erro. Confirmar o registro da transação na gestão privada e na Hotmart; não presumir que uma resposta HTTP 200 significa liberação.
- Trocar o endereço de entrega somente depois desses testes. O banco antigo foi verificado vazio no início da migração; repetir essa verificação antes da troca se houver edição paralela.

## Limites e manutenção

Não há cobrança por chamadas de IA. Serviços Google têm limites de armazenamento, execução, criação/conversão de documentos e envio de e-mails. A conta deve ter espaço e cotas adequados ao volume. Documentação: https://developers.google.com/apps-script/guides/services/quotas e https://developers.google.com/apps-script/guides/web .

O gatilho roda a cada minuto, monta um pedido por execução e pode recuperar falhas interrompidas. Pedidos incompletos e falhas ficam visíveis para nova tentativa. O envio de e-mail tem fila; uma interrupção logo após o envio pode levar a uma nova mensagem na recuperação. O sistema não promete envio exatamente uma vez.

Não há limpeza automática do histórico ou PDFs nesta primeira versão; acompanhe o espaço e defina a política de retenção antes de crescer. A leitura das planilhas é integral; grandes volumes exigem testes de desempenho e manutenção.

## Testes locais

`node google-apps-script/tests/run.cjs`

Validam sintaxe, links de uso único, revogação, isolamento de pedidos, autorização editorial, aprovação de conteúdo, idempotência, seleção e eventos de compra/reembolso com serviços Google simulados. Não substituem execução autorizada no Apps Script nem validação visual dos PDFs.
