/* Roteiro ampliado da cópia isolada de homologação (35 DEMO preservados + 54 homologação = 89).
 * Estado salvo separadamente dos dados operacionais. Zero chamadas automáticas de rede e zero credenciais,
 * endereços, portas, rotas internas ou caminhos de banco embutidos no código. */
(function(){
 'use strict';
 const suiteVersion='atalho-tests-3.1-rotulos-20261227';
 const storageKey='lavia-car-wash-atalho-test-suite-v1';
 const statuses={
  untested:'Não executado',
  passed:'Passou',
  failed:'Falhou',
  blocked:'Pendente / bloqueado'
 };
 let autoNetworkCalls=0;
 let activeFilters={scope:'all',status:'all',query:''};
 let lastRunnerMessage='';

 /* 35 testes originais da DEMO preservados integralmente (T01 a T35). */
 const demoCases=[
  {id:'T01',suite:'demo',gate:'demo',section:'Início',name:'Abertura e aviso da DEMO',where:'Menu principal → Início; leia o aviso DEMO pública.',data:'Nenhum dado novo.',expected:'A página identifica a demonstração, informa que os dados usados são fictícios e locais e não exige login.'},
  {id:'T02',suite:'demo',gate:'demo',section:'Início',name:'Cobertura e limites exibidos',where:'Início → abra “DEMO, cobertura e limites”; confira o aviso de cobertura.',data:'Somente o estado de sessão já exibido.',expected:'A tela informa que os dados são fictícios e locais e que fonte indisponível não é zero. Não comprova sincronização, ausência de falhas ou integrações.'},
  {id:'T03',suite:'demo',gate:'demo',section:'Pátio e lavagem',name:'Menu lateral e detalhes persistentes',where:'Menu lateral → 5. Pátio e lavagem; depois aba Testes.',data:'Abra T03, filtre por T03 e depois limpe a busca, mantendo o teste visível.',expected:'O menu lateral abre Pátio e lavagem; o item aberto da aba Testes permanece aberto durante atualizações e só fecha com clique manual no resumo.'},
  {id:'T04',suite:'demo',gate:'demo',section:'Início',name:'Demonstração guiada sem gravar',where:'Menu lateral → Testes → Ver demonstração guiada → avance uma etapa → Fechar guia.',data:'Nenhum dado novo; não confirme cadastros.',expected:'O guia apresenta as telas sem criar OS, reserva, contato ou lançamento.'},
  {id:'T05',suite:'demo',gate:'demo',section:'Diagnóstico local DEMO',name:'Abrir diagnóstico local',where:'Menu principal → Diagnóstico local DEMO.',data:'Nenhum dado novo.',expected:'A área informa que observa dados locais desta sessão e não é agente de IA, monitoramento contínuo ou suporte conectado.'},
  {id:'T06',suite:'demo',gate:'demo',section:'Diagnóstico local DEMO',name:'Consultar documento salvo',where:'Diagnóstico local DEMO → Verificar leitura agora.',data:'Documento DEMO que já exista neste navegador; não crie dados para este teste.',expected:'A tela descreve apenas o que conseguiu ler. Uma leitura vazia não testa gravação nem prova saúde completa.'},
  {id:'T07',suite:'demo',gate:'demo',section:'Diagnóstico local DEMO',name:'Conferir limites do relatório',where:'Diagnóstico local DEMO → Preparar relatório; leia a prévia e feche sem copiar/enviar.',data:'Nenhum dado pessoal; use somente observações fictícias.',expected:'O relatório permanece local e sanitizado. Não repara, apaga, reenvia, restaura nem envia dados automaticamente.'},
  {id:'T08',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Abrir Pátio e ler etapas',where:'Menu principal → Pátio.',data:'Cenário fictício disponível nesta DEMO; se estiver vazio, não invente uma OS real.',expected:'O quadro mostra as etapas operacionais disponíveis; consultar a tela não inicia lavagem nem altera ordem.'},
  {id:'T09',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Filtrar e buscar veículo fictício',where:'Pátio → campo Buscar placa ou cliente e filtro Etapa.',data:'Use uma placa fictícia exibida no conjunto demonstrativo; limpe busca/filtro ao final.',expected:'Resultados acompanham a busca e a etapa selecionada; limpar filtros restaura o quadro.'},
  {id:'T10',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Abrir uma OS demonstrativa',where:'Pátio → cartão fictício → Ver OS.',data:'Selecione um registro demonstrativo existente.',expected:'Detalhes da OS aparecem; fechar a consulta mantém o status sem avançar etapa.'},
  {id:'T11',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Validar entrada sem placa',where:'＋ Receber veículo → deixe Placa confirmada vazia e tente continuar.',data:'Nenhuma placa; não salve.',expected:'A validação explica que falta a placa obrigatória e impede criar a OS.'},
  {id:'T12',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Preencher veículo de teste',where:'＋ Receber veículo → etapa de identificação do veículo.',data:'Placa fictícia TST1A23; modelo/cor “Hatch azul QA”; sem fotos reais.',expected:'O fluxo aceita a placa de teste e apresenta os campos opcionais claramente. Não use dados de clientes.'},
  {id:'T13',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Conferir serviço e valor antes da entrada',where:'Receber veículo → Serviço e atendimento → confira preço → avance para Conferir entrada.',data:'Lavagem externa · R$ 45,00 no cenário atual; nota “QA fictício”.',expected:'Serviço e valor aparecem para revisão antes de salvar; são demonstrativos e não geram cobrança.'},
  {id:'T14',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Revisar resumo da OS',where:'Fluxo Receber veículo → tela de revisão antes de confirmar.',data:'TST1A23 · Hatch azul QA · Lavagem externa.',expected:'Resumo confere os dados informados e permite voltar para corrigir antes de criar a OS.'},
  {id:'T15',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Criar OS fictícia local',where:'Na revisão, confirme apenas a entrada DEMO; localize TST1A23 no Pátio.',data:'Cliente “Teste QA”, placa TST1A23, sem telefone ou foto.',expected:'A OS de teste aparece no estado inicial e fica somente neste navegador. Ao concluir o roteiro, remova apenas esse registro, se houver opção.'},
  {id:'T16',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Avançar etapas da OS de teste',where:'Pátio → abra TST1A23 → use ações de avanço e qualidade disponíveis.',data:'Somente a OS fictícia TST1A23 criada para este roteiro.',expected:'As etapas mudam na demonstração e a OS mantém o histórico esperado. Nenhum serviço físico é iniciado.'},
  {id:'T17',suite:'demo',gate:'demo',section:'Pátio e ordem de serviço',name:'Conferir retirada sem pagamento',where:'OS pronta → Registrar entrega; leia requisitos e feche sem confirmar.',data:'TST1A23 ainda sem pagamento registrado.',expected:'A tela informa pendências/requisitos da retirada. Não registre pagamento nem confirme entrega.'},
  {id:'T18',suite:'demo',gate:'demo',section:'Agenda',name:'Abrir agenda da unidade',where:'Menu principal → Agenda.',data:'Nenhum dado novo; observe data, fuso e disponibilidade.',expected:'A agenda mostra o calendário e identifica limites locais; não promete disponibilidade sincronizada em tempo real.'},
  {id:'T19',suite:'demo',gate:'demo',section:'Agenda',name:'Consultar horários livres',where:'Agenda → Horários livres → escolha serviço/data → Atualizar horários.',data:'Lavagem externa; data de hoje da unidade; não confirme horário.',expected:'A lista é calculada a partir da configuração DEMO. Consultar horários não cria reserva.'},
  {id:'T20',suite:'demo',gate:'demo',section:'Agenda',name:'Criar reserva fictícia e conferir',where:'Agenda → ＋ Novo agendamento → formulário; use Revisar sem gravar para conferir. Se testar a gravação, confirme somente a reserva DEMO.',data:'Cliente “Teste QA”; veículo TST1A23; contato fictício ou em branco se opcional; horário livre.',expected:'Se confirmada, a reserva aparece na agenda e fica local. Não envia mensagem; cancele/remova apenas a reserva de teste ao terminar.'},
  {id:'T21',suite:'demo',gate:'demo',section:'Agenda',name:'Impedir conflito de horário',where:'Agenda → tente selecionar o mesmo box e intervalo já usados em T20; não salve.',data:'Data/horário da reserva fictícia T20.',expected:'Conflito ou capacidade indisponível é sinalizado e a reserva conflitante não é criada.'},
  {id:'T22',suite:'demo',gate:'demo',section:'Ordens de serviço',name:'Consultar ordens anteriores',where:'Menu principal → Ordens de serviço.',data:'Selecione registros fictícios exibidos nesta DEMO.',expected:'A lista informa filtros e datas; consultar não altera status, pagamento ou dados do registro.'},
  {id:'T23',suite:'demo',gate:'demo',section:'Ordens de serviço',name:'Filtrar histórico por período/serviço',where:'Ordens de serviço → filtros de data e serviço.',data:'Período que inclua os registros de demonstração; escolha Lavagem completa se disponível.',expected:'Lista e totais acompanham os filtros; período inválido é sinalizado sem gravar alteração.'},
  {id:'T24',suite:'demo',gate:'demo',section:'Ordens de serviço',name:'Abrir OS pelo histórico',where:'Ordens de serviço → cartão fictício → Ver OS.',data:'Um registro demonstrativo existente, não dados pessoais.',expected:'A OS selecionada abre com o mesmo identificador, serviço e situação do histórico; voltar preserva a navegação.'},
  {id:'T25',suite:'demo',gate:'demo',section:'Clientes e veículos',name:'Abrir diretório de veículos',where:'Menu principal → Clientes e veículos → Veículos.',data:'Use placa fictícia já mostrada pela DEMO ou TST1A23 após criá-la.',expected:'A lista e os filtros de situação aparecem; busca aceita o dado fictício sem alterar o cadastro.'},
  {id:'T26',suite:'demo',gate:'demo',section:'Clientes e veículos',name:'Abrir contatos',where:'Clientes e veículos → Contatos.',data:'Contato fictício do cenário, se houver.',expected:'Lista de contatos abre e as relações com veículos/visitas são descritas sem mesclar pessoas apenas por nome ou telefone.'},
  {id:'T27',suite:'demo',gate:'demo',section:'Clientes e veículos',name:'Buscar contato',where:'Contatos → buscar contato por nome; depois pesquise termo inexistente.',data:'“Teste QA”; depois “Contato QA inexistente”.',expected:'Busca filtra correspondências e exibe estado vazio compreensível; nenhuma mensagem é enviada.'},
  {id:'T28',suite:'demo',gate:'demo',section:'Clientes e veículos',name:'Cadastrar contato fictício',where:'Contatos → Novo contato → preencher e salvar na DEMO.',data:'Nome “Teste QA”; telefone fictício somente se obrigatório; não associe contato real.',expected:'Contato salvo aparece somente neste navegador. Remova/arquive apenas o contato de teste ao concluir.'},
  {id:'T29',suite:'demo',gate:'demo',section:'Indicadores',name:'Consultar resultados por período',where:'Menu principal → Indicadores → selecione período e consulte.',data:'Período que inclua registros fictícios visíveis.',expected:'Gráficos e totais acompanham o período e indicam as fontes; leitura não salva novos dados.'},
  {id:'T30',suite:'demo',gate:'demo',section:'Indicadores',name:'Conferir limites dos indicadores',where:'Indicadores → leia notas, definições e estimativas.',data:'Nenhum dado novo.',expected:'A tela diferencia registros manuais, estimativas e comparações; não apresenta os valores como lucro ou saldo bancário confirmado.'},
  {id:'T31',suite:'demo',gate:'demo',section:'Financeiro',name:'Consultar recebimentos',where:'Menu principal → Financeiro → Recebimentos.',data:'Leia somente lançamentos fictícios existentes.',expected:'Método e totais aparecem como registros demonstrativos. Não clique em Registrar pagamento.'},
  {id:'T32',suite:'demo',gate:'demo',section:'Financeiro',name:'Conferir despesas e caixa',where:'Financeiro → Despesas e Conferência de caixa; somente leitura.',data:'Nenhuma nova despesa, suprimento, retirada ou fechamento.',expected:'Áreas separam lançamentos manuais e totais. Não faça pagamento nem registre fechamento/conferência.'},
  {id:'T33',suite:'demo',gate:'demo',section:'Configurações',name:'Ler unidade, boxes e serviços',where:'Menu principal → Configurações → dados da unidade e Serviços e preços.',data:'Leia unidade e serviços fictícios; não edite nem salve.',expected:'Valores, duração e boxes ficam visíveis e identificados como exemplo; não há alteração persistida.'},
  {id:'T34',suite:'demo',gate:'demo',section:'Configurações',name:'Ler agenda, fuso e integrações',where:'Configurações → horários/agenda e observações da DEMO.',data:'Nenhum dado novo; não use telefone real.',expected:'Fuso, horários e limitações ficam claros. WhatsApp, QR, pagamento online e assistente de IA não devem ser acionados.'},
  {id:'T35',suite:'demo',gate:'demo',section:'Serviços adicionais',name:'Ver oferta sem enviar ou cobrar',where:'Menu principal → Serviços adicionais; leia a prévia e os avisos.',data:'Não confirme oferta, não abra WhatsApp e não copie/envie mensagem.',expected:'A oferta é identificada como simulação. Nenhuma mensagem, integração externa ou cobrança é iniciada.'}
 ];

 /* 54 novos testes de homologação isolada (T36 a T89), incluindo quatro cenários de persistência. */
 const homologationCases=[
  /* 1. Servidor e conectividade (6 testes: T36-T41) */
  {
   id:'T36',suite:'homologacao',gate:'homologacao',section:'Servidor e conectividade',
   name:'Saúde local do servidor de homologação',
   env:'Homologação local isolada (servidor de teste ativo em endereço local informado na sessão).',
   precondition:'Servidor de homologação iniciado em cópia isolada com banco fictício e modo padrão sem cabeçalhos sintéticos.',
   where:'Somente em homologação separada, consulte manualmente o endereço de saúde autorizado do servidor de teste.',
   data:'Somente endereço local digitado na hora pelo avaliador; nenhuma credencial.',
   expected:'O servidor responde com status HTTP 200 e payload válido de saúde, sem erros no console e sem expor dados internos.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T37',suite:'homologacao',gate:'homologacao',section:'Servidor e conectividade',
   name:'CORS credenciado para a origem local autorizada',
   env:'Homologação local isolada (painel/adaptador na origem local autorizada + servidor isolado ativo).',
   precondition:'Servidor configurado para aceitar exatamente a origem local da sessão de teste.',
   where:'Na origem local autorizada, acione a verificação sob demanda ou uma leitura credenciada e inspecione a resposta no navegador.',
   data:'Origem local da própria sessão; sem dados reais.',
   expected:'A resposta libera exatamente a origem local autorizada com credenciais habilitadas e cabeçalho Vary adequado.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T38',suite:'homologacao',gate:'homologacao',section:'Servidor e conectividade',
   name:'Bloqueio de CORS para origem externa não autorizada',
   env:'Homologação local isolada (suíte de servidor ou cliente HTTP controlado).',
   precondition:'Servidor isolado ativo esperando somente a origem local configurada.',
   where:'Envie uma requisição de teste simulando um cabeçalho Origin externo não autorizado e uma requisição sem Origin.',
   data:'Origem externa fictícia de teste.',
   expected:'O servidor não retorna cabeçalho de liberação de origem nem de credenciais para origens externas ou ausentes.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T39',suite:'homologacao',gate:'homologacao',section:'Servidor e conectividade',
   name:'Servidor indisponível sem inventar resultado',
   env:'Navegador na cópia isolada com servidor parado ou endereço local sem serviço escutando.',
   precondition:'Nenhum serviço respondendo no endereço local informado para o teste.',
   where:'Em “Execução assistida”, informe manualmente um endereço local sem servidor ativo e clique em “Simular servidor indisponível”.',
   data:'Endereço local inativo digitado apenas na hora.',
   expected:'A tela acusa erro real de conexão/indisponibilidade, registra evidência objetiva e nunca inventa resultado Passou para o servidor.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T40',suite:'homologacao',gate:'homologacao',section:'Servidor e conectividade',
   name:'Nenhuma chamada local automática em origem pública ou ao abrir a aba',
   env:'Navegador na cópia isolada (e conferência preventiva para futura publicação pública).',
   precondition:'Painel aberto sem clicar em nenhum botão da seção “Execução assistida”.',
   where:'Abra o painel, acesse a aba Testes, confira a aba Rede do navegador e verifique manualmente o comportamento da interface.',
   data:'Nenhum dado inserido.',
   expected:'Zero chamadas automáticas para endereços locais; em origem pública, a execução de rede permanece desabilitada.',
   readiness:'Escopo implementado nesta cópia isolada. Executável diretamente no navegador.'
  },
  {
   id:'T41',suite:'homologacao',gate:'pendente',section:'Servidor e conectividade',
   name:'HTTPS, cookie Secure e proteção CSRF para publicação real',
   env:'Ambiente de produção/homologação com TLS real (ainda indisponível).',
   precondition:'Infraestrutura HTTPS, certificado válido e política anti-CSRF aprovados por Rodrigo.',
   where:'Bloquear este item até existir servidor com HTTPS, atributo Secure nos cookies e verificação CSRF implementada.',
   data:'Não aplicável nesta etapa.',
   expected:'Cookies trafegam apenas via HTTPS com Secure e mutações autenticadas validam proteção CSRF. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: requisito de produção ainda sem contrato nem infraestrutura.'
  },

  /* 2. Banco, migração e restore (9 testes: T42-T50) */
  {
   id:'T42',suite:'homologacao',gate:'homologacao',section:'Banco, migração e restore',
   name:'Inicialização limpa do banco SQLite isolado',
   env:'Homologação local isolada em banco SQLite fictício novo.',
   precondition:'Arquivo de banco fictício ainda inexistente na pasta temporária de QA.',
   where:'Inicie o servidor isolado apontando para um banco novo e confira criação das tabelas e registro das migrações.',
   data:'Banco temporário vazio, sem dados reais.',
   expected:'Todas as tabelas estruturais e migrações versionadas são criadas sem erros e sem alterar outros bancos.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T43',suite:'homologacao',gate:'homologacao',section:'Banco, migração e restore',
   name:'Persistência de cadastros e reservas após reinício do servidor',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Dono fictício autenticado com cliente, veículo e reserva gravados no banco isolado.',
   where:'Grave registros fictícios, encerre o processo do servidor, reinicie apontando para o mesmo banco isolado e consulte novamente.',
   data:'Cliente e veículo fictícios criados exclusivamente para o ensaio.',
   expected:'Todos os registros criados antes do reinício permanecem íntegros e acessíveis após a retomada.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T44',suite:'homologacao',gate:'homologacao',section:'Banco, migração e restore',
   name:'Migração versionada de sessões preservando sessões existentes',
   env:'Homologação local isolada (SQLite sintético em versão anterior de migração).',
   precondition:'Banco fictício posicionado na migração anterior com uma sessão válida já gravada.',
   where:'Reinicie o servidor atual sobre o banco simulado na versão anterior e teste a sessão existente antes e depois de novo reinício.',
   data:'Sessão fictícia sintética criada apenas para o teste.',
   expected:'A migração aditiva é registrada sem apagar a tabela existente e a sessão prévia continua autenticada.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T45',suite:'homologacao',gate:'homologacao',section:'Banco, migração e restore',
   name:'Migração recriando tabela de sessões e preservando reservas',
   env:'Homologação local isolada (SQLite sintético sem tabela de sessões).',
   precondition:'Banco fictício com reservas gravadas, removendo em ambiente de teste apenas a tabela de sessões e o marcador da última migração.',
   where:'Reinicie o servidor sobre o banco modificado, faça novo login fictício e conte as reservas existentes.',
   data:'Reservas fictícias gravadas previamente no ensaio.',
   expected:'O servidor recria a tabela de sessões, aplica a migração versionada, aceita novo login e preserva 100% das reservas.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T46',suite:'homologacao',gate:'homologacao',section:'Banco, migração e restore',
   name:'Geração de backup consistente do banco isolado',
   env:'Homologação local isolada (SQLite com dados fictícios de duas contas).',
   precondition:'Banco isolado contendo clientes, veículos, reservas, OS e foto fictícia.',
   where:'Execute a rotina de cópia consistente do SQLite para um arquivo de backup isolado e valide a integridade estrutural.',
   data:'Somente registros fictícios das contas de teste.',
   expected:'O arquivo de backup é gerado sem corrupção, sem travar o banco ativo e sem tocar dados reais.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T47',suite:'homologacao',gate:'homologacao',section:'Banco, migração e restore',
   name:'Restore do banco isolado preservando contas A, B e fotos',
   env:'Homologação local isolada (segunda instância apontando para o backup restaurado).',
   precondition:'Backup consistente gerado em T46.',
   where:'Suba uma instância limpa apontando para o arquivo restaurado, autentique conta fictícia A e conta fictícia B e confira dados e hash da foto.',
   data:'Contas fictícias A e B com registros distintos.',
   expected:'Reservas, OS, fotos (hash íntegro) e separação entre contas permanecem idênticos ao estado anterior ao backup.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T48',suite:'homologacao',gate:'homologacao',section:'Banco, migração e restore',
   name:'Restore operando sem cabeçalhos sintéticos de teste',
   env:'Homologação local isolada na instância restaurada.',
   precondition:'Instância restaurada iniciada com o modo de cabeçalhos sintéticos desligado.',
   where:'Envie requisições protegidas contendo apenas cabeçalhos sintéticos sem cookie de sessão válido.',
   data:'Nenhuma sessão autenticada.',
   expected:'Todas as rotas protegidas da instância restaurada rejeitam o acesso com status 401.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T49',suite:'homologacao',gate:'pendente',section:'Banco, migração e restore',
   name:'Política operacional de backup, retenção e restauração agendada',
   env:'Infraestrutura operacional definitiva (ainda não implementada).',
   precondition:'Procedimento escrito e automatizado de backup periódico, retenção, verificação de integridade e alerta.',
   where:'Manter bloqueado até entrega e validação do procedimento operacional de produção.',
   data:'Não aplicável nesta etapa.',
   expected:'Backups automáticos verificáveis com retenção definida e teste periódico de restore. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: falta procedimento operacional de backup e retenção.'
  },
  {
   id:'T50',suite:'homologacao',gate:'pendente',section:'Banco, migração e restore',
   name:'Integração com banco definitivo fora do SQLite de teste',
   env:'Banco relacional de produção integrado à aplicação (ainda não conectado).',
   precondition:'Camada de persistência integrada ao banco definitivo aprovado (ex.: SQL Server ou banco gerenciado).',
   where:'Manter bloqueado enquanto o servidor operar apenas sobre SQLite local de teste.',
   data:'Não aplicável nesta etapa.',
   expected:'Aplicação executa migrações, transações e isolamento no banco definitivo sem regressão. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: banco definitivo ainda não integrado ao servidor.'
  },

  /* 3. Login, sessão e isolamento (10 testes: T51-T60) */
  {
   id:'T51',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Rotas protegidas rejeitam acesso sem sessão autenticada',
   env:'Homologação local isolada (modo padrão sem cabeçalhos sintéticos).',
   precondition:'Servidor isolado ativo e cliente sem cookie de sessão.',
   where:'Consulte rotas protegidas de leitura e escrita sem autenticar e observe os códigos retornados.',
   data:'Sem sessão e sem credenciais.',
   expected:'Todas as rotas protegidas retornam status 401 e não vazam dados de nenhuma conta.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T52',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Login bloqueado com credencial fictícia inválida',
   env:'Homologação local isolada (navegador + servidor isolado).',
   precondition:'Tela de entrada sem sessão ativa.',
   where:'Informe uma combinação incorreta de usuário/senha fictícios e envie o formulário.',
   data:'Credencial fictícia propositalmente incorreta.',
   expected:'O servidor responde 401, a interface informa erro de autenticação, limpa o campo de senha e mantém a agenda oculta.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T53',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Login válido do dono fictício A com cookie HttpOnly',
   env:'Homologação local isolada (navegador + servidor isolado).',
   precondition:'Servidor isolado ativo na origem autorizada.',
   where:'Autentique com a conta fictícia A informada na sessão de homologação e confira agenda carregada e visibilidade de cookies no script.',
   data:'Conta fictícia A fornecida apenas na sessão local de QA.',
   expected:'Login retorna 200, carrega somente os dados da unidade A, limpa o campo de senha e mantém o cookie de sessão inacessível ao JavaScript.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T54',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Persistência da sessão após recarregar a página (F5)',
   env:'Homologação local isolada (navegador + servidor isolado).',
   precondition:'Sessão válida do dono fictício A recém-autenticada.',
   where:'Recarregue a página com F5 e aguarde a restauração automática de sessão.',
   data:'Sessão ativa criada em T53.',
   expected:'O painel/adaptador mantém a conta fictícia A autenticada e reexibe sua agenda sem exigir novo login.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T55',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Logout encerra sessão, oculta dados e invalida reuso do cookie',
   env:'Homologação local isolada (navegador + servidor isolado).',
   precondition:'Sessão ativa de uma conta fictícia.',
   where:'Acione Sair, recarregue com F5 e tente reutilizar o cookie anterior em nova chamada protegida.',
   data:'Cookie da sessão encerrada.',
   expected:'Logout retorna 200, oculta e limpa a agenda, F5 permanece sem sessão e o cookie revogado passa a receber 401.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T56',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Logout sem sessão, com token inventado ou já revogado retorna 401',
   env:'Homologação local isolada (suíte de servidor isolado).',
   precondition:'Servidor isolado ativo.',
   where:'Acione saída sem cookie, com cookie inventado, após logout prévio e com sessão expirada.',
   data:'Cookies ausentes, inválidos ou revogados.',
   expected:'Todos os casos inválidos retornam status 401; apenas o encerramento de uma sessão válida retorna 200.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T57',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Expiração automática da sessão interrompe consultas e retorna ao login',
   env:'Homologação local isolada (navegador + banco/servidor isolado).',
   precondition:'Sessão autenticada cujo prazo de validade foi atingido ou retroagido no banco de teste.',
   where:'Com a sessão expirada, acione atualização de agenda ou consulta protegida.',
   data:'Sessão fictícia expirada.',
   expected:'O servidor responde 401 e remove a sessão expirada; a interface oculta os dados, limpa a lista e solicita nova entrada.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T58',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Isolamento rigoroso entre dono fictício A e dono fictício B',
   env:'Homologação local isolada (duas sessões fictícias distintas).',
   precondition:'Dono A e dono B possuem registros próprios no banco isolado.',
   where:'Autenticado como dono B, liste a agenda e tente consultar ou alterar diretamente um ID criado pelo dono A.',
   data:'IDs fictícios pertencentes ao dono A.',
   expected:'Listagens mostram apenas registros do dono B e tentativas cruzadas retornam 404 sem alterar nem revelar dados do dono A.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T59',suite:'homologacao',gate:'homologacao',section:'Login, sessão e isolamento',
   name:'Troca de conta no navegador limpa resíduos da conta anterior',
   env:'Homologação local isolada (navegador + servidor isolado).',
   precondition:'Navegador anteriormente autenticado no dono fictício A.',
   where:'Saia da conta A, entre na conta fictícia B, confira a agenda e recarregue com F5.',
   data:'Contas fictícias A e B em sequência no mesmo navegador.',
   expected:'Apenas os registros do dono B aparecem, sem qualquer resíduo visual da conta A, inclusive após F5.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T60',suite:'homologacao',gate:'pendente',section:'Login, sessão e isolamento',
   name:'Papéis de acesso, rate limit, auditoria e recuperação de senha',
   env:'Autenticação de produção / provedor de identidade (ainda não implementado).',
   precondition:'Definição e implementação de papéis, limite de tentativas de login, trilha de auditoria e rotação/recuperação de credenciais.',
   where:'Manter bloqueado até conclusão dos requisitos de segurança de produção.',
   data:'Não aplicável nesta etapa.',
   expected:'Tentativas excessivas são limitadas, papéis restringem ações e eventos críticos ficam auditados. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: autenticação definitiva e controles de produção ainda pendentes.'
  },

  /* 4. Agenda, concorrência e idempotência (12 testes: T61-T72) */
  {
   id:'T61',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Criação e listagem de reserva fictícia em horário disponível',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Dono fictício autenticado com cliente e veículo fictícios cadastrados.',
   where:'Crie uma reserva válida em horário livre e consulte a agenda da mesma data.',
   data:'Data futura fictícia e horário sem lotação.',
   expected:'Criação retorna 201 e a consulta da data devolve a reserva recém-criada dentro da unidade autenticada.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T62',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Limite de 3 boxes sob 4 criações simultâneas no mesmo horário',
   env:'Homologação local isolada (suíte concorrente em Node 22).',
   precondition:'Horário livre com capacidade máxima de 3 boxes na unidade fictícia.',
   where:'Dispare 4 requisições simultâneas de criação de reserva para a mesma data e horário.',
   data:'4 reservas fictícias concorrentes no mesmo slot.',
   expected:'Exatamente 3 requisições retornam 201 e 1 retorna 409; o banco mantém no máximo 3 reservas ativas no horário.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T63',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Reativação bloqueada quando os 3 boxes já estão ocupados',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Horário com 3 reservas ativas e 1 reserva cancelada adicional.',
   where:'Tente alterar o status da reserva cancelada de volta para confirmada com o horário lotado.',
   data:'Reserva fictícia previamente cancelada no mesmo horário.',
   expected:'O servidor rejeita a reativação com status 409 e mantém exatamente 3 reservas ativas.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T64',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Reativação liberada após cancelamento abrir 1 vaga',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Cenário de T63 com uma das 3 reservas ativas recém-cancelada.',
   where:'Cancele uma reserva ativa no horário lotado e tente novamente reativar a reserva cancelada.',
   data:'Reservas fictícias do mesmo slot.',
   expected:'A reativação passa a ser aceita com status 200 e o horário volta a totalizar 3 reservas ativas.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T65',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Corrida entre reativação e nova criação disputando a última vaga',
   env:'Homologação local isolada (múltiplas rodadas concorrentes em Node 22).',
   precondition:'Horário com 2 reservas ativas e 1 reserva cancelada disputando a 3ª vaga.',
   where:'Dispare em paralelo a reativação da reserva cancelada e a criação de uma nova reserva no mesmo horário.',
   data:'Operações simultâneas na última vaga fictícia.',
   expected:'Exatamente 1 operação vence (200/201), a outra recebe 409 e o total final permanece cravado em 3 ativas.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T66',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Disputa pela última vaga entre duas sessões autenticadas distintas',
   env:'Homologação local isolada (duas sessões simultâneas do mesmo dono).',
   precondition:'Horário com 2 reservas ativas e duas sessões autenticadas abertas para a mesma unidade.',
   where:'Envie simultaneamente uma criação de reserva em cada sessão para a última vaga livre.',
   data:'Duas sessões fictícias disputando a 3ª vaga.',
   expected:'Uma sessão recebe 201, a outra recebe 409 e a capacidade de 3 boxes não é excedida.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T67',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Idempotência devolve o mesmo registro com chave e corpo idênticos',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Horário disponível e chave de idempotência fictícia nova.',
   where:'Envie duas vezes a mesma criação de reserva usando a mesma chave de idempotência e o mesmo corpo JSON.',
   data:'Chave de idempotência fictícia repetida com dados idênticos.',
   expected:'A repetição devolve o mesmo identificador sem criar reserva duplicada nem consumir segunda vaga.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T68',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Conflito ao reutilizar chave de idempotência com corpo diferente',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Chave de idempotência já registrada em T67.',
   where:'Reenvie a mesma chave de idempotência alterando serviço, horário ou outro campo do corpo.',
   data:'Mesma chave de idempotência com payload divergente.',
   expected:'O servidor rejeita com status 409 e preserva intacta a reserva criada originalmente.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T69',suite:'homologacao',gate:'homologacao',section:'Agenda, concorrência e idempotência',
   name:'Rejeição de data inexistente no filtro de consulta da agenda (achado P2)',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Sessão autenticada consultando a listagem de reservas por data.',
   where:'Consulte a agenda passando uma data calendário impossível (como 30 de fevereiro) no parâmetro de data.',
   data:'Data inexistente fictícia.',
   expected:'Deve retornar erro de validação (422). Atenção: enquanto o servidor atual retornar 200 com lista vazia, registrar Falhou com evidência.',
   readiness:'Achado P2 conhecido em homologação isolada; manter rigor e marcar Falhou até correção confirmada.'
  },
  {
   id:'T70',suite:'homologacao',gate:'pendente',section:'Agenda, concorrência e idempotência',
   name:'Contrato completo de agenda (duração, box específico, feriados e fuso)',
   env:'Servidor com contrato completo de agenda (ainda não implementado).',
   precondition:'Endpoints e regras comerciais para duração por serviço, alocação por box, feriados e fuso horário.',
   where:'Manter bloqueado até definição e implementação do contrato completo de agenda.',
   data:'Não aplicável nesta etapa.',
   expected:'Disponibilidade respeita duração variável, box escolhido, feriados e fuso da unidade. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: contrato de agenda completo ainda em aberto.'
  },
  {
   id:'T71',suite:'homologacao',gate:'pendente',section:'Agenda, concorrência e idempotência',
   name:'Disputa pela última vaga em dois navegadores reais no painel integrado',
   env:'Dois navegadores conectados ao fluxo de criação de reserva do painel (ainda indisponível).',
   precondition:'Painel/adaptador integrado com criação de reserva via servidor (o adaptador atual é somente leitura).',
   where:'Manter bloqueado até o formulário de agendamento do painel gravar no servidor isolado.',
   data:'Não aplicável nesta etapa.',
   expected:'Dois operadores enviando a última vaga no navegador recebem 1 confirmação e 1 aviso claro de conflito. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: adaptador atual é somente leitura; criação via UI ainda não integrada.'
  },
  {
   id:'T72',suite:'homologacao',gate:'pendente',section:'Agenda, concorrência e idempotência',
   name:'Sincronização entre página pública de agendamento e agenda do painel',
   env:'Integração completa entre página de agendamento e servidor (ainda bloqueada).',
   precondition:'Aprovação de contrato, autenticação, proteção contra abuso e integração ponta a ponta.',
   where:'Manter bloqueado até liberação expressa de integração entre agendamento e painel.',
   data:'Não aplicável nesta etapa.',
   expected:'Reserva confirmada na página de agendamento reflete na agenda do dono sem conflito nem exposição de dados. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: sincronização pública ainda fora do escopo autorizado.'
  },

  /* 5. OS, fotos e validação (8 testes: T73-T80) */
  {
   id:'T73',suite:'homologacao',gate:'homologacao',section:'OS, fotos e validação',
   name:'Abertura de OS a partir de reserva e bloqueio de OS duplicada',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Reserva fictícia ativa sem OS vinculada.',
   where:'Crie uma OS vinculada à reserva e, em seguida, tente criar uma segunda OS para a mesma reserva.',
   data:'ID da reserva fictícia criada no ensaio.',
   expected:'A primeira criação retorna 201 e a tentativa duplicada é rejeitada com 409 sem duplicar a OS.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T74',suite:'homologacao',gate:'homologacao',section:'OS, fotos e validação',
   name:'Bloqueio de cancelamento de reserva que já possui OS ativa',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'Reserva fictícia vinculada à OS criada em T73.',
   where:'Tente atualizar a reserva para cancelada enquanto existir OS vinculada.',
   data:'Reserva fictícia já vinculada a OS.',
   expected:'O servidor bloqueia o cancelamento com status 409 e mantém o estado consistente entre reserva e OS.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T75',suite:'homologacao',gate:'homologacao',section:'OS, fotos e validação',
   name:'Corrida entre cancelamento da reserva e criação de OS',
   env:'Homologação local isolada (rodadas concorrentes em Node 22).',
   precondition:'Reserva fictícia ativa sem OS vinculada.',
   where:'Dispare simultaneamente o cancelamento da reserva e a abertura de OS para o mesmo registro, conferindo o estado final no banco.',
   data:'Reserva fictícia dedicada à disputa.',
   expected:'Apenas uma operação vence (200/201), a outra recebe 409 e nunca existe reserva cancelada com OS ativa no banco.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T76',suite:'homologacao',gate:'homologacao',section:'OS, fotos e validação',
   name:'Anexo de foto fictícia na OS com conferência de integridade',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'OS fictícia aberta no dono autenticado.',
   where:'Envie uma imagem fictícia sintética dentro do limite permitido para a OS e confirme hash salvo e isolamento entre contas.',
   data:'Imagem sintética fictícia pequena, sem foto real de cliente.',
   expected:'O envio retorna 201 com hash SHA-256 consistente e permanece inacessível para outra conta.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T77',suite:'homologacao',gate:'homologacao',section:'OS, fotos e validação',
   name:'Rejeição de foto acima do limite ou com formato inválido',
   env:'Homologação local isolada (servidor + SQLite fictício).',
   precondition:'OS fictícia existente.',
   where:'Envie um arquivo fictício com tipo não permitido ou acima do limite máximo de tamanho configurado.',
   data:'Conteúdo sintético inválido ou acima do limite.',
   expected:'O servidor recusa com status de erro de cliente (400/413/415/422) sem gravar lixo nem encerrar o processo.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T78',suite:'homologacao',gate:'homologacao',section:'OS, fotos e validação',
   name:'Rejeição de corpos JSON inválidos (null, array, número, texto e booleano)',
   env:'Homologação local isolada (suíte de servidor em Node 22).',
   precondition:'Servidor isolado ativo.',
   where:'Envie corpos JSON literais null, [], 42, "texto" e true para rotas de login e criação/atualização.',
   data:'Payloads sintéticos malformados/não-objeto.',
   expected:'Todas as tentativas retornam status 400 com mensagem clara e zero erros internos 500.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T79',suite:'homologacao',gate:'pendente',section:'OS, fotos e validação',
   name:'Contrato completo de etapas da OS (PATCH) e listagem/leitura de fotos',
   env:'Servidor com contrato completo de OS e fotos (ainda não implementado).',
   precondition:'Definição e implementação de transições de etapa, notas e listagem/leitura/remoção de fotos via API.',
   where:'Manter bloqueado até o contrato completo de OS e mídia existir no servidor.',
   data:'Não aplicável nesta etapa.',
   expected:'Mudanças de etapa e consultas de fotos respeitam isolamento, validação e integridade. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: contrato de PATCH de OS e listagem de fotos ainda pendente.'
  },
  {
   id:'T80',suite:'homologacao',gate:'pendente',section:'OS, fotos e validação',
   name:'Contratos de caixa, financeiro e configurações no servidor',
   env:'Servidor com módulos financeiro e de configurações (fora do escopo atual).',
   precondition:'Aprovação de escopo e contratos específicos para recebimentos, despesas, caixa e configuração de unidade.',
   where:'Manter bloqueado; caixa e configurações permanecem explicitamente fora do escopo desta etapa.',
   data:'Não aplicável nesta etapa.',
   expected:'Operações financeiras e de unidade só serão validadas após contrato aprovado. Enquanto pendente, nunca marcar Passou.',
   readiness:'Pendente / bloqueado: financeiro, caixa e configurações seguem fora do escopo.'
  },

  /* 6. Interface, erros e recarga (5 testes: T81-T85) */
  {
   id:'T81',suite:'homologacao',gate:'homologacao',section:'Interface, erros e recarga',
   name:'Recarga (F5) preserva marcações e evidências sem alterar dados DEMO',
   env:'Navegador nesta cópia isolada.',
   precondition:'Aba Testes aberta com marcação e evidência preenchidas em um teste.',
   where:'Registre uma observação de teste, recarregue a página (F5), reabra a aba Testes e confirme separação dos dados operacionais da DEMO.',
   data:'Observação fictícia de QA na aba Testes.',
   expected:'Marcações e evidências reaparecem após F5 e os registros operacionais da DEMO permanecem inalterados.',
   readiness:'Escopo implementado nesta cópia isolada. Executável diretamente no navegador.'
  },
  {
   id:'T82',suite:'homologacao',gate:'homologacao',section:'Interface, erros e recarga',
   name:'Descarte de resposta atrasada fora de ordem (proteção por época)',
   env:'Homologação local isolada (navegador + adaptador com atraso simulado).',
   precondition:'Duas consultas seguidas ou consulta seguida de logout/troca de conta.',
   where:'Simule resposta lenta para a primeira consulta enquanto uma segunda consulta mais recente (ou logout) já foi concluída.',
   data:'Respostas fictícias fora de ordem no ensaio.',
   expected:'A resposta atrasada obsoleta é descartada e não sobrescreve a tela atual nem reexibe dados após logout.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T83',suite:'homologacao',gate:'homologacao',section:'Interface, erros e recarga',
   name:'Limpeza de senha e retorno de foco após erro, login ou logout',
   env:'Homologação local isolada (navegador + adaptador).',
   precondition:'Tela de autenticação do adaptador carregada.',
   where:'Teste erro de login, login válido e logout verificando o conteúdo do campo de senha e o elemento focado pelo teclado.',
   data:'Credencial fictícia da sessão de homologação.',
   expected:'A senha é limpa imediatamente após submissão e o foco retorna ao controle esperado sem perder navegação por teclado.',
   readiness:'Escopo implementado na homologação isolada. Permanece Não executado até conferência nesta sessão.'
  },
  {
   id:'T84',suite:'homologacao',gate:'homologacao',section:'Interface, erros e recarga',
   name:'Acessibilidade de alertas e bloqueio de clique duplicado (achados P3)',
   env:'Homologação local isolada (navegador + adaptador).',
   precondition:'Adaptador carregado em estado de erro e durante atualização de agenda.',
   where:'Inspecione se mensagens de erro usam role="alert" e se o botão de atualizar aplica disabled/aria-busy durante a requisição.',
   data:'Ação de erro e recarga fictícias.',
   expected:'Erros são anunciados com role="alert" e o botão evita cliques duplicados. Enquanto o adaptador não ajustar esses pontos P3, registrar Falhou.',
   readiness:'Observações P3 conhecidas no adaptador; registrar resultado real observado.'
  },
  {
   id:'T85',suite:'homologacao',gate:'homologacao',section:'Interface, erros e recarga',
   name:'Layout Branco e Azul responsivo e preservação integral dos 35 testes',
   env:'Navegador nesta cópia isolada em desktop e mobile.',
   precondition:'Aba Testes aberta na cópia isolada.',
   where:'Alterne entre desktop e mobile (390px), teste os filtros e verifique manualmente o comportamento da interface.',
   data:'Nenhum dado operacional.',
   expected:'Visual Branco e Azul preservado sem rolagem lateral, 35 casos DEMO intactos + 54 novos (89 no total) sem duplicação e sem prometer integração completa.',
   readiness:'Escopo implementado nesta cópia isolada. Executável diretamente no navegador.'
  },
  {id:'T86',suite:'homologacao',gate:'homologacao',section:'Persistência da aba Testes',name:'Falha explícita de gravação mantém o resultado anterior',env:'Navegador nesta cópia isolada com localStorage controlado para lançar erro.',precondition:'Há resultado anterior salvo para um caso fictício.',where:'Aba Testes → altere o status e provoque falha de gravação.',data:'Status anterior fictício; nenhum dado operacional.',expected:'A UI restaura o status anterior, mantém a observação e anuncia a falha sem subir o contador.'},
  {id:'T87',suite:'homologacao',gate:'homologacao',section:'Persistência da aba Testes',name:'Gravação silenciosa é confirmada por leitura',env:'Navegador nesta cópia isolada com armazenamento que ignora a escrita.',precondition:'O armazenamento não lança erro, mas não devolve o valor gravado.',where:'Aba Testes → altere status ou observação e observe o aviso de persistência.',data:'Status e observação fictícios.',expected:'A leitura de retorno detecta a divergência, preserva o resultado anterior e informa que a gravação não foi confirmada.'},
  {id:'T88',suite:'homologacao',gate:'homologacao',section:'Persistência da aba Testes',name:'Status inválido não altera o caso nem o contador',env:'Navegador nesta cópia isolada; injeção somente no armazenamento local de teste.',precondition:'Registro com status desconhecido para um ID válido.',where:'Recarregue a aba Testes após inserir status inválido no registro local.',data:'Valor inválido fictício, como `unknown`.',expected:'statusOf normaliza para “Não executado”, sem marcar Passou/Falhou e sem alterar o contador de forma indevida.'},
  {id:'T89',suite:'homologacao',gate:'homologacao',section:'Persistência da aba Testes',name:'Sucesso com leitura preserva status e observação',env:'Navegador nesta cópia isolada com localStorage funcional.',precondition:'Armazenamento disponível e leitura de retorno idêntica ao conteúdo escrito.',where:'Aba Testes → marque um caso e registre uma observação; recarregue a página.',data:'Status e observação fictícios, sem credenciais.',expected:'A leitura confirma a gravação, o status e a observação permanecem após recarregar e o contador corresponde ao estado salvo.'
  }
 ];

 // Legacy definitions and stored T01–T89 results remain intact, but are not shown,
 // counted or cleared in the current manual exercise list.
 const legacyCases=[...demoCases,...homologationCases];
 const practiceFixtures=Object.freeze({
  T90:{name:'Beatriz Fictícia',plate:'FIC9A91',model:'Fiat Uno',color:'amarelo'},
  T91:{name:'César Fictício',plate:'FIC9A92',model:'Toyota Etios',color:'cinza'},
  T92:{name:'Larissa Fictícia',plate:'FIC9A93',model:'Ford Ka',color:'prata'}
 });
 const practiceCases=[
  ...Object.entries(practiceFixtures).map(([id,x],i)=>({id,suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:(i+1)+'. Cadastro de cliente e veículo · '+x.name,env:'DEMO pública, somente neste navegador.',precondition:'Pesquise '+x.plate+' na aba 3. Consulta de clientes e veículos. Se já existir, confira a ficha; não duplique.',where:'1. Cadastro de clientes e veículos → Novo cliente → Cadastrar. Digite os campos abaixo. Para testar o anexo, baixe a imagem fictícia pelo link deste teste e depois selecione-a em Foto cadastral. Salvar cadastro. Abra 3. Consulta de clientes e veículos, procure a placa e confira. Volte a Testes para marcar o resultado. Repita uma vez por ficha.',data:'Nome: '+x.name+' | Telefone: deixe vazio (opcional) | Placa: '+x.plate+' | Modelo: '+x.model+' | Cor: '+x.color+' | Foto: baixe a imagem ilustrativa do veículo pelo link abaixo (JPEG/PNG até 256 KB). Se indisponível, use o cartão de teste alternativo. CPF não é solicitado.',expected:'Uma ficha da pessoa e do veículo, placa/modelo/cor iguais aos campos e foto de teste visível na Consulta ao buscar a placa e após F5. Nenhuma OS ou reserva é criada automaticamente.',fixture:x})),
  {id:'T93',suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:'4. Criar um agendamento',env:'DEMO pública; reserva fictícia somente neste navegador.',precondition:'Teste 1 concluído: Beatriz / FIC9A91. Se já existe reserva para esse veículo no horário selecionado, consulte antes de criar outra.',where:'1. Cadastro → selecione Beatriz Fictícia e FIC9A91 → Agendar. Confira os dados vinculados. Escolha Lavagem externa, data de hoje se houver horário livre; caso contrário, próxima disponível. Não force uma reserva em data indisponível. Revisar sem gravar → confirmar uma única reserva fictícia. Abra 2. Consulta de agendamentos e selecione a data usada.',data:'Cliente Beatriz Fictícia; placa FIC9A91; Fiat Uno amarelo; serviço Lavagem externa; preço do catálogo mostrado pelo sistema (sem alterar), horário e box disponíveis.',expected:'Exatamente uma reserva fictícia com a identidade correta, serviço/hora visíveis na Agenda. Não cria OS, não cobra nem envia mensagem.'},
  {id:'T94',suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:'5. Cadastrar uma ordem de serviço',env:'DEMO pública; atendimento fictício.',precondition:'Testes 1 e 2 concluídos. Preferência: receber a reserva da Beatriz (FIC9A91) do Teste 4, se a ação Receber estiver disponível na data. Se for futura ou indisponível, use César (FIC9A92) em uma entrada independente. Pátio precisa ter capacidade; se já houver OS aberta para a placa escolhida, consulte a existente e não duplique.',where:'Se a reserva da Beatriz puder ser recebida, abra 2. Consulta de agendamentos, localize FIC9A91 e use Receber. Caso a reserva seja futura ou esteja indisponível (por exemplo, domingo sem atendimento), faça o ensaio independente com César: 5. Pátio e lavagem → Registrar entrada → localize FIC9A92 → Receber veículo. Não receba a reserva futura antecipadamente. Baixe somente a imagem e/ou cartão correspondente à placa escolhida. Na etapa Veículo e fotos, use Escolher foto da galeria; confirme nome e placa, escolha o serviço contratado na reserva ou Lavagem externa para César, box livre ou espera, revise e confirme uma única entrada. Abra 6. Ordens de serviço e entrega → Cadastrar ordem de serviço e confira a mesma OS/atendimento. Consulte o Histórico. Não inicie lavagem, registre pagamento nem entregue o carro.',data:'Beatriz Fictícia / FIC9A91 / Fiat Uno amarelo / serviço da reserva do Teste 4; OU César Fictício / FIC9A92 / Toyota Etios cinza / Lavagem externa. Observação “Ensaio de OS fictícia”; box livre ou espera. Anexe apenas o arquivo da placa escolhida. Sem chave, pagamento ou entrega real.',expected:'Uma única OS vinculada à visita e veículo correto, ligada à reserva somente se recebeu Beatriz pela Agenda. Anexo fictício visível, OS presente no Pátio e histórico. Se a capacidade estiver cheia, marque Pendente / bloqueado e não force entrada.'},
  {id:'T95',suite:'pratica',gate:'demo',section:'Roteiro manual · Cadastro e operação',name:'6. Cadastrar uma conta a pagar',env:'Financeiro da DEMO, sem transferência bancária, pagamento ou cobrança.',precondition:'Verifique se já existe a despesa/conta de exemplo “Produtos de limpeza – prática”; não repita se já registrada.',where:'7. Financeiro → Contas a pagar → Nova conta → preencha a ficha abaixo → Salvar conta. Confira primeiro o valor em aberto. O cadastro de conta não possui campo de comprovante. Para testar também o anexo, baixe o comprovante SEM VALOR abaixo; somente na DEMO, use Registrar pagamento externo, selecione Pix fictício, data de hoje e anexe o arquivo; confirme apenas a baixa simulada se quiser fazer esse teste. Não faça Pix, pagamento ou transferência reais.',data:'Descrição: Produtos de limpeza – prática | Fornecedor: Fornecedor Fictício | Categoria: Produtos de limpeza (ou Produtos) | Valor: R$ 48,90 | Vencimento: data de hoje ou próxima data válida | Observações: Teste manual fictício | Comprovante: arquivo sintético sem valor, disponível abaixo (somente se simular a baixa DEMO).',expected:'Uma única conta de R$ 48,90, fornecedor e vencimento. Se não simular baixa, fica em aberto e não entra nas despesas pagas. Se confirmar a baixa fictícia opcional, fica Paga no histórico DEMO com comprovante acessível. Nenhum movimento bancário real.'},
  {id:'T96',suite:'pratica',gate:'pendente',section:'Roteiro manual · Cadastro e operação',name:'7. WhatsApp Business · teste real aguardando integração',env:'Meta: número oficial de teste, início gratuito se disponível e sem cobrança; somente destinatário cadastrado/autorizado.',precondition:'A integração real do webhook e do número de teste ainda NÃO está validada. O menu simulado passou 27/27; isso não comprova mensagens reais. Não envie mensagens, não gere token nem contrate plano por este roteiro.',where:'Depois que Aion confirmar a integração Meta real e o destinatário de teste: enviar Oi para o número de teste autorizado; conferir três opções; responder 1, 2 e 3 em ensaios separados. A opção 1 precisa abrir o mesmo agendamento público DEMO; a 2 informa preços fictícios; a 3 orienta falar com atendente, sem prometer atendimento humano integrado. Até a confirmação, mantenha este teste Pendente / bloqueado.',data:'Opção 1: Agendar · https://rodrigocamargo0801-del.github.io/car-wash-demo/agendamento/ | Opção 2: Preços · catálogo DEMO | Opção 3: Atendente · teste, sem contato real. Use só número de teste Meta e dados fictícios.',expected:'Somente após validação real: menu e respostas chegam pelo WhatsApp de teste, o link abre a página DEMO, sem transações ou contatos reais. Agora não há evidência de envio real, então não pode marcar Passou.',readiness:'BLOQUEADO: conexão real WhatsApp/Meta e webhook não comprovadas; 27/27 somente na simulação.'}
 ];
 const cases=practiceCases;
 const visibleTestLabel=item=>item.suite==='pratica'?'Teste '+(Number(item.id.slice(1))-89):item.id;
 const visibleTestName=item=>item.suite==='pratica'?item.name.replace(/^\d+\.\s*/, ''):item.name;

 function esc(value){
  return String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 }
 function read(){
  try{
   const value=JSON.parse(localStorage.getItem(storageKey)||'{}');
   return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  }catch{return {};}
 }
 function write(data){
  try{
   const encoded=JSON.stringify(data);
   localStorage.setItem(storageKey,encoded);
   return localStorage.getItem(storageKey)===encoded;
  }catch{return false;}
 }
 function showSaveStatus(message){
  const el=document.querySelector('#test-suite-save-status');
  if(el)el.textContent=message;
 }
 function defaultStatus(item){
  return item.gate==='pendente'?'blocked':'untested';
 }
 function statusOf(item,data){
  const saved=data[item.id]?.status;
  if(item.gate==='pendente'){
   if(saved==='failed'||saved==='blocked')return saved;
   return 'blocked';
  }
  return Object.prototype.hasOwnProperty.call(statuses,saved)?saved:'untested';
 }
 function setCaseResult(id,status,note,appendNote){
  const item=cases.find(c=>c.id===id);
  if(!item||!Object.prototype.hasOwnProperty.call(statuses,status))return false;
  let nextStatus=status;
  if(item.gate==='pendente'&&nextStatus==='passed')nextStatus='blocked';
  const data=read();
  const prev=data[id]||{};
  const previousStatus=statusOf(item,data);
  const nextNote=appendNote&&prev.note?prev.note+'\n'+note:(note!==undefined?note:(prev.note||''));
  data[id]={...prev,status:nextStatus,note:nextNote,updatedAt:new Date().toISOString()};
  const saved=write(data);
  if(!saved){
   const select=document.querySelector('[data-test-status="'+id+'"]');
   if(select)select.value=previousStatus;
   const textarea=document.querySelector('[data-test-note="'+id+'"]');
   if(textarea)textarea.value=typeof prev.note==='string'?prev.note:'';
   showSaveStatus('Falha ao salvar a marcação. O resultado anterior foi mantido na tela; confira o armazenamento antes de continuar.');
   return false;
  }
  const select=document.querySelector('[data-test-status="'+id+'"]');
  const textarea=document.querySelector('[data-test-note="'+id+'"]');
  const badge=document.querySelector('[data-state-for="'+id+'"]');
  if(select)select.value=nextStatus;
  if(textarea&&note!==undefined)textarea.value=nextNote;
  if(badge){badge.textContent=statuses[nextStatus]||statuses.untested;badge.dataset.status=nextStatus;}
  updateSummary();
  showSaveStatus('Resultado salvo neste navegador.');
  return true;
 }
 function getSummary(){
  const data=read();
  const counts={passed:0,failed:0,untested:0,blocked:0,total:cases.length,demo:cases.length-1,homologacao:0,pratica:cases.length};
  cases.forEach(item=>{counts[statusOf(item,data)]++;});
  return counts;
 }
 function matchesFilters(item,data){
  if(activeFilters.scope==='demo'&&item.suite!=='demo')return false;
  if(activeFilters.scope==='homologacao'&&item.suite!=='homologacao')return false;
  if(activeFilters.scope==='executable'&&item.gate!=='homologacao')return false;
  if(activeFilters.scope==='pendente'&&item.gate!=='pendente')return false;
  const st=statusOf(item,data);
  if(activeFilters.status!=='all'&&st!==activeFilters.status)return false;
  if(activeFilters.query){
   const q=activeFilters.query.toLowerCase();
   const hay=[visibleTestLabel(item),item.section,visibleTestName(item),item.where,item.data,item.expected,item.env||'',item.precondition||'',item.readiness||''].join(' ').toLowerCase();
   if(!hay.includes(q))return false;
  }
  return true;
 }
 function renderCase(item,data){
  const status=statusOf(item,data);
  const note=typeof data[item.id]?.note==='string'?data[item.id].note:'';
  const gateBadge=item.suite==='pratica'?(item.gate==='pendente'?'<span class="test-case-origin" data-origin="pendente">Aguardando integração real</span>':'<span class="test-case-origin" data-origin="demo">Teste manual DEMO</span>'):item.suite==='demo'
   ?'<span class="test-case-origin" data-origin="demo">DEMO preservado</span>'
   :(item.gate==='pendente'
     ?'<span class="test-case-origin" data-origin="pendente">Pendente / sem contrato</span>'
     :'<span class="test-case-origin" data-origin="homologacao">Homologação isolada</span>');
  const detailsRows=[];
  if(item.env)detailsRows.push('<div><dt>Ambiente necessário</dt><dd>'+esc(item.env)+'</dd></div>');
  if(item.precondition)detailsRows.push('<div><dt>Condição inicial</dt><dd>'+esc(item.precondition)+'</dd></div>');
  detailsRows.push('<div><dt>'+(item.suite==='demo'?'Onde clicar':'Passo a passo (clique / ação)')+'</dt><dd>'+esc(item.where)+'</dd></div>');
  detailsRows.push('<div><dt>Dados fictícios</dt><dd>'+esc(item.data)+'</dd></div>');
  detailsRows.push('<div><dt>Resultado esperado</dt><dd>'+esc(item.expected)+'</dd></div>');
  if(item.fixture)detailsRows.push('<div><dt>Foto fictícia para baixar e anexar</dt><dd><a class="test-case-origin" href="assets/testes-cadastro/'+esc(item.fixture.plate)+'.jpg" download="'+esc(item.fixture.plate)+'-foto-ficticia.jpg" data-practice-jpeg="'+esc(item.id)+'">Baixar foto ilustrativa · '+esc(item.fixture.plate)+'</a><p>Arquivo demonstrativo para anexar manualmente no Cadastro. Se estiver indisponível, o download oferece um cartão PNG alternativo, claramente identificado como não sendo foto de veículo.</p></dd></div>');
  if(item.id==='T94')detailsRows.push('<div><dt>Arquivo de vistoria fictícia</dt><dd><a class="test-case-origin" href="assets/testes-cadastro/FIC9A91.jpg" download="FIC9A91-foto-ficticia.jpg" data-practice-jpeg="T90">Baixar foto ilustrativa do Fiat Uno · FIC9A91</a> <button type="button" data-practice-photo="T94">Baixar cartão PNG da vistoria de FIC9A91</button><br><a class="test-case-origin" href="assets/testes-cadastro/FIC9A92.jpg" download="FIC9A92-foto-ficticia.jpg" data-practice-jpeg="T91">Baixar foto ilustrativa do Toyota Etios · FIC9A92</a> <button type="button" data-practice-photo="T94B">Baixar cartão PNG da vistoria de FIC9A92</button><p>Escolha somente os arquivos da placa recebida. Anexe manualmente na entrada. A foto é ilustrativa e o cartão é sintético; nenhum deles comprova a condição real do carro.</p></dd></div>');
  if(item.id==='T95')detailsRows.push('<div><dt>Comprovante fictício (baixa DEMO opcional)</dt><dd><button type="button" data-practice-photo="T95">Baixar comprovante PNG · SEM VALOR</button><p>Use apenas no ensaio de anexo da baixa manual DEMO, nunca como comprovante de pagamento real.</p></dd></div>');
  if(item.readiness)detailsRows.push('<div><dt>Situação de prontidão</dt><dd>'+esc(item.readiness)+'</dd></div>');

  const options=item.gate==='pendente'
   ?'<option value="blocked"'+(status==='blocked'?' selected':'')+'>Pendente / bloqueado</option><option value="failed"'+(status==='failed'?' selected':'')+'>Falhou</option>'
   :'<option value="untested"'+(status==='untested'?' selected':'')+'>Não executado</option><option value="passed"'+(status==='passed'?' selected':'')+'>Passou</option><option value="failed"'+(status==='failed'?' selected':'')+'>Falhou</option><option value="blocked"'+(status==='blocked'?' selected':'')+'>Pendente / bloqueado</option>';

  const lockNote=item.gate==='pendente'
   ?'<p class="test-case-lock">Integração real ainda não confirmada: Passou permanece bloqueado. Não faça envio ou cobrança.</p>'
   :'';

  return '<details class="test-case" id="'+item.id.toLowerCase()+'" data-suite="'+item.suite+'" data-gate="'+item.gate+'">'+
   '<summary>'+
    '<span class="test-case-title"><strong>'+esc(visibleTestLabel(item))+'</strong><span>'+esc(visibleTestName(item))+'</span>'+gateBadge+'</span>'+
    '<span class="test-case-state" data-state-for="'+esc(item.id)+'" data-status="'+esc(status)+'">'+esc(statuses[status])+'</span>'+
   '</summary>'+
   '<div class="test-case-body">'+
    '<dl>'+detailsRows.join('')+'</dl>'+
    lockNote+
    '<div class="test-case-controls">'+
     '<label>Resultado<select data-test-status="'+esc(item.id)+'" aria-label="Resultado '+esc(visibleTestLabel(item))+'">'+options+'</select></label>'+
     '<label>Evidência e observações<textarea data-test-note="'+esc(item.id)+'" rows="2" maxlength="1500" placeholder="Registre status observado, passos de reprodução ou evidência da sessão.">'+(esc(note))+'</textarea></label>'+
    '</div>'+
   '</div>'+
  '</details>';
 }
 function updateSummary(){
  const s=getSummary();
  const box=document.querySelector('.test-suite-count');
  if(box){
   box.innerHTML='<strong>'+s.passed+' passou · '+s.failed+' falhou</strong>'+
    '<span>'+s.untested+' não executado(s) · '+s.blocked+' pendente(s)/bloqueado(s)</span>'+
    '<small>Total: '+s.total+' etapas manuais</small>';
  }
 }
 const rememberedOpenCases=new Set(['t90']);
 function captureOpenCases(){document.querySelectorAll('#test-suite-sections details.test-case').forEach(node=>{if(node.open)rememberedOpenCases.add(node.id);else rememberedOpenCases.delete(node.id);});return new Set(rememberedOpenCases);}
 function restoreOpenCases(ids){ids.forEach(id=>{const node=document.getElementById(id);if(node&&node.matches('details.test-case'))node.open=true;});}
 function renderSections(){
  const container=document.querySelector('#test-suite-sections');
  if(!container)return;
  const openCases=captureOpenCases(),scrollTop=container.scrollTop;
  const data=read();
  const visible=cases.filter(item=>matchesFilters(item,data));
  if(!visible.length){
   container.innerHTML='<p class="test-suite-empty" role="status">Nenhum teste corresponde aos filtros selecionados. Limpe os filtros para ver os '+cases.length+' casos.</p>';
   return;
  }
  const sections=Array.from(new Set(visible.map(item=>item.section)));
  container.innerHTML=sections.map(section=>{
   const items=visible.filter(item=>item.section===section);
   const isHomolog=items[0]?.suite==='homologacao';
   const tag=items[0]?.suite==='pratica'?'<span class="test-section-tag" data-kind="demo">Preencher pessoalmente</span>':isHomolog?'<span class="test-section-tag" data-kind="homologacao">Homologação isolada</span>':'<span class="test-section-tag" data-kind="demo">DEMO preservada</span>';
   return '<section class="test-suite-section"><h3>'+esc(section)+' <small>'+items.length+' teste(s)</small> '+tag+'</h3>'+items.map(item=>renderCase(item,data)).join('')+'</section>';
  }).join('');
  restoreOpenCases(openCases);container.scrollTop=scrollTop;
 }
 function render(){
  const openCases=captureOpenCases();
  const s=getSummary();
  const html='<section class="test-suite" aria-labelledby="test-suite-heading">'+
   '<div class="test-suite-head">'+
    '<div><span class="eyebrow">CAR WASH DEMO · ROTEIRO MANUAL</span><h2 id="test-suite-heading">Testes práticos · 7 etapas</h2>'+
    '<p>Cadastre três clientes e veículos pessoalmente; depois teste o agendamento, a ordem de serviço e a conta a pagar. O WhatsApp real está aguardando integração. Abra uma etapa de cada vez, siga os dados fictícios e depois marque o resultado.</p></div>'+
    '<div class="test-suite-count" role="status" aria-live="polite"><strong>'+s.passed+' passou · '+s.failed+' falhou</strong>'+
    '<span>'+s.untested+' não executado(s) · '+s.blocked+' pendente(s)/bloqueado(s)</span><small>Total: '+s.total+' etapas manuais</small></div>'+
   '</div>'+
   '<p class="test-suite-safety"><strong>Importante:</strong> nenhum cadastro, reserva, OS, conta ou mensagem é criado ao abrir esta aba. Use somente os dados fictícios abaixo e confirme manualmente na DEMO. Não envie mensagens, não efetue pagamentos reais e não use dados pessoais.</p>'+
   '<p id="test-suite-save-status" class="test-suite-status" role="status" aria-live="polite"></p>'+
   '<div class="test-suite-actions"><button type="button" data-view="customers">Abrir Cadastro</button><button type="button" data-view="home">Abrir Início</button><button type="button" id="export-atalho-test-report">Exportar relatório local (.md)</button><button type="button" id="clear-atalho-test-results">Limpar apenas resultados deste roteiro</button></div>'+
   '<div class="test-suite-filters" role="region" aria-label="Filtros dos testes"><label>Situação<select id="test-filter-status">'+
     '<option value="all"'+(activeFilters.status==='all'?' selected':'')+'>Todas as situações</option>'+
     '<option value="untested"'+(activeFilters.status==='untested'?' selected':'')+'>Não executado</option>'+
     '<option value="passed"'+(activeFilters.status==='passed'?' selected':'')+'>Passou</option>'+
     '<option value="failed"'+(activeFilters.status==='failed'?' selected':'')+'>Falhou</option>'+
     '<option value="blocked"'+(activeFilters.status==='blocked'?' selected':'')+'>Pendente / bloqueado</option></select></label>'+
     '<label>Buscar etapa<input id="test-filter-query" type="search" value="'+esc(activeFilters.query)+'" placeholder="Ex.: Teste 1, FIC9A91, WhatsApp"></label></div>'+
   '<div id="test-suite-sections"></div>'+
   '<p class="test-suite-foot">Marque Passou somente depois de observar o resultado. Não executado e Pendente / bloqueado não contam como aprovação.</p>'+
  '</section>';

  const content=document.querySelector('#content');
  if(content)content.innerHTML=html;
  renderSections();
  restoreOpenCases(openCases);
 }

 function exportSanitizedReport(){
  const s=getSummary();
  const data=read();
  const lines=[
   '# Relatório local · Aba Testes Car Wash',
   '',
   '- Versão do roteiro: `'+suiteVersion+'`',
   '- Gerado localmente em: `'+new Date().toISOString()+'`',
   '- Resumo: '+s.passed+' passou · '+s.failed+' falhou · '+s.untested+' não executado(s) · '+s.blocked+' pendente(s)/bloqueado(s) (total '+s.total+' etapas manuais)',
   '- Aviso: relatório gerado neste navegador, contendo as observações digitadas; não inclua dados pessoais, credenciais, caminhos internos ou endpoints.',
   '',
   '| Teste | Bloco | Origem | Status | Evidência |',
   '|---|---|---|---|---|'
  ];
  cases.forEach(item=>{
  const st=statuses[statusOf(item,data)];
   const originLabel=item.suite==='pratica'?(item.gate==='pendente'?'WhatsApp real bloqueado':'Prática manual DEMO'):item.suite==='demo'?'DEMO':(item.gate==='pendente'?'Pendente/bloqueado':'Homologação');
   const note=String(data[item.id]?.note||'').replace(/[\r\n]+/g,' ').replace(/\|/g,'/').trim()||'—';
   lines.push('| '+visibleTestLabel(item)+' | '+item.section+' | '+originLabel+' | '+st+' | '+note+' |');
  });
  const blob=new Blob([lines.join('\n')+'\n'],{type:'text/markdown;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download='relatorio-testes-carwash-local.md';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 document.addEventListener('change',event=>{
  const target=event.target;
  if(target.matches('[data-test-status]')){
   const id=target.dataset.testStatus;
   const item=cases.find(c=>c.id===id);
   if(item&&item.gate==='pendente'&&target.value==='passed'){
    target.value='blocked';
    return;
   }
   setCaseResult(id,target.value);
   if(activeFilters.status!=='all')renderSections();
   return;
  }
  if(target.id==='test-filter-scope'){activeFilters.scope=target.value;renderSections();return;}
  if(target.id==='test-filter-status'){activeFilters.status=target.value;renderSections();return;}
 });

 document.addEventListener('input',event=>{
  const target=event.target;
  if(target.matches('[data-test-note]')){
   const id=target.dataset.testNote;
   const data=read();
   const previous=typeof data[id]?.note==='string'?data[id].note:'';
   data[id]={...(data[id]||{}),note:target.value};
   const saved=write(data);
   if(saved){
    showSaveStatus('Observação salva neste navegador.');
   }else{
    target.value=previous;
    showSaveStatus('Não foi possível salvar a observação. O valor anterior foi restaurado; tente novamente.');
   }
   return;
  }
  if(target.id==='test-filter-query'){
   activeFilters.query=target.value.trim();
   renderSections();
  }
 });

 function savePracticeDownload(blob,filename){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);showSaveStatus('Arquivo fictício preparado para baixar. Nenhum cadastro foi criado.');
 }
 function downloadPracticeCard(id){
  const x=practiceFixtures[id],isInspection=id==='T94'||id==='T94B',isProof=id==='T95',inspection=id==='T94B'?practiceFixtures.T91:practiceFixtures.T90;if(!x&&!isInspection&&!isProof)return;
  const canvas=document.createElement('canvas');canvas.width=780;canvas.height=480;
  const ctx=canvas.getContext('2d');if(!ctx){showSaveStatus('Não foi possível gerar a imagem de teste.');return;}
  ctx.fillStyle='#f0f6ff';ctx.fillRect(0,0,780,480);ctx.fillStyle='#0754ba';ctx.fillRect(0,0,780,85);
  ctx.fillStyle='#fff';ctx.font='bold 30px sans-serif';ctx.fillText(isProof?'COMPROVANTE FICTÍCIO — SEM VALOR':isInspection?'VISTORIA FICTÍCIA — SEM VALOR':'CAR WASH · TESTE FICTÍCIO',24,52);
  ctx.fillStyle='#173b62';ctx.font='bold 50px sans-serif';ctx.fillText(isProof?'R$ 48,90':isInspection?inspection.plate:x.plate,35,166);
  ctx.font='bold 30px sans-serif';ctx.fillText(isProof?'Produtos de limpeza – prática':isInspection?inspection.model+' · '+inspection.color:x.model+' · '+x.color,35,230);
  ctx.font='22px sans-serif';ctx.fillText(isProof?'Fornecedor Fictício · baixa DEMO opcional':isInspection?'Teste de foto de entrada da OS':'Cartão alternativo para testar anexo de cadastro',35,293);
  ctx.fillText(isProof?'Nenhum pagamento foi realizado.':isInspection?'Não comprova o estado do veículo.':'Não é foto de veículo nem vistoria.',35,333);
  ctx.font='bold 22px sans-serif';ctx.fillText('SOMENTE DEMONSTRAÇÃO',35,411);
  canvas.toBlob(blob=>{if(!blob||blob.size>256*1024){showSaveStatus('Não foi possível gerar PNG até 256 KB.');return;}savePracticeDownload(blob,isProof?'comprovante-ficticio-SEM-VALOR.png':isInspection?inspection.plate+'-vistoria-ficticia.png':x.plate+'-cartao-ficticio.png');},'image/png');
 }
 async function downloadPracticeJPEG(id,link){
  const x=practiceFixtures[id];if(!x)return;
  try{
   const response=await fetch(link.href,{method:'GET',credentials:'same-origin',cache:'no-store'});
   if(!response.ok)throw Error('missing');
   const blob=await response.blob();if(blob.type!=='image/jpeg'||blob.size<4||blob.size>256*1024)throw Error('invalid');
   const sig=new Uint8Array(await blob.slice(0,3).arrayBuffer());if(sig[0]!==255||sig[1]!==216||sig[2]!==255)throw Error('invalid');
   savePracticeDownload(blob,x.plate+'-foto-ficticia.jpg');
  }catch{downloadPracticeCard(id);}
 }
 document.addEventListener('click',event=>{
  const jpeg=event.target.closest('[data-practice-jpeg]');if(jpeg){event.preventDefault();downloadPracticeJPEG(jpeg.dataset.practiceJpeg,jpeg);return;}
  const photo=event.target.closest('[data-practice-photo]');if(photo){downloadPracticeCard(photo.dataset.practicePhoto);return;}
  if(event.target.closest('#clear-atalho-test-results')){
   if(!window.confirm('Limpar somente as marcações e observações destas sete etapas? O roteiro anterior permanece salvo.'))return;
   try{
    const data=read();cases.forEach(item=>delete data[item.id]);if(!write(data))throw Error('clear failed');
    lastRunnerMessage='';
    render();
    showSaveStatus('Marcações e observações limpas.');
   }catch{
    showSaveStatus('Não foi possível limpar as marcações. Confira o armazenamento antes de continuar.');
   }
   return;
  }
  if(event.target.closest('#export-atalho-test-report')){
   exportSanitizedReport();
   return;
  }
 });

 window.LaviaTestSuite={
  version:suiteVersion,
  render:render,
  count:cases.length,
  demoCount:cases.length-1,
  newCount:cases.length,
  legacyCount:legacyCases.length,
  getLegacyCases:()=>legacyCases.map(c=>({...c})),
  blockedCount:cases.filter(c=>c.gate==='pendente').length,
  getCases:()=>cases.map(c=>({...c})),
  getSummary:getSummary,
  getAutoNetworkCalls:()=>autoNetworkCalls
 };
})();
