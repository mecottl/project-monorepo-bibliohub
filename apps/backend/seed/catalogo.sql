-- Catálogo de demostración: 95 libros con autores, editoriales, categorías y proveedores.
-- Idempotente: se puede ejecutar varias veces. Requiere el empleado «admin1» (para el inventario inicial).
-- Las portadas (imagen_key) se suben aparte con scripts/subir-portadas-supabase.mjs.
begin;

insert into categoria (nombre, descripcion)
select v.n, v.d from (values
  ('Ciencia Ficción','Novela y relato de ciencia ficción, distopías y viajes espaciales.'),
  ('Fantasía','Mundos mágicos, épica y cuentos de hadas.'),
  ('Misterio','Novela negra, policiaca y de suspenso.'),
  ('Terror','Relatos de horror, lo sobrenatural y lo macabro.'),
  ('Romance','Novelas de amor y pasiones literarias.'),
  ('Narrativa','Novela y cuento clásico y contemporáneo.'),
  ('Poesía','Poesía y teatro en verso.'),
  ('Ensayo','Ensayo, filosofía, ciencia y pensamiento.'),
  ('Infantil','Lecturas para niños y jóvenes lectores.')
) v(n, d)
where not exists (select 1 from categoria c where c.nombre = v.n);

create temp table _l (isbn text, titulo text, autor text, editorial text, pais text, categoria text, sinopsis text, imagen_key text, pv numeric, pc numeric, stock int) on commit drop;
insert into _l values
('9788418037542','Fundación','Isaac Asimov','Nova','España','Ciencia Ficción','Un matemático predice la caída del Imperio Galáctico y crea una fundación para acortar los siglos de oscuridad que vendrán.','548235b2-b2f1-46ed-93c7-95d9265aee0e.jpg',449,274,20),
('9788411404266','Un mundo feliz','Aldous Huxley','Planeta DeAgostini','España','Ciencia Ficción','Una sociedad estable y feliz se sostiene con condicionamiento, consumo y drogas, hasta que un salvaje cuestiona el precio de esa felicidad.','96c7d167-961b-4745-a95a-45796019435b.jpg',579,365,42),
('9788499083636','La guerra de los mundos','H. G. Wells','Debolsillo','España','Ciencia Ficción','Una invasión marciana arrasa Inglaterra y deja a la humanidad frente a una tecnología que no puede igualar.','98b3b832-0cff-4309-8fa6-a09cb2186513.jpg',328,210,30),
('9788413935126','La máquina del tiempo','H. G. Wells','RBA','España','Ciencia Ficción','Un inventor viaja al año 802701 y descubre cómo ha evolucionado la humanidad dividida en dos especies.','6f8a2ea7-544d-4db4-bdc4-48720efc45f4.jpg',519,353,26),
('9788435004442','El fin de la infancia','Arthur C. Clarke','Minotauro','España','Ciencia Ficción','Unos misteriosos visitantes llegan para guiar a la humanidad hacia una era de paz con un destino inesperado.','f8bc5c6f-1f34-4f13-8162-b657cdf0f59e.jpg',449,269,20),
('9788490245460','El juego de Ender','Orson Scott Card','Panini','Italia','Ciencia Ficción','Un niño genio es entrenado en una escuela militar espacial para defender a la Tierra de una nueva invasión alienígena.','c2a525a3-e3b9-4c20-afe2-32f468a5c4ca.jpg',538,328,16),
('9788445001257','El hobbit','J. R. R. Tolkien','Timun Mas','España','Fantasía','Bilbo Bolsón abandona su cómoda madriguera para acompañar a trece enanos a recuperar un tesoro custodiado por un dragón.','4caa6570-438b-4627-85d0-f59630b8ff74.jpg',468,323,36),
('9788419275202','Harry Potter y el prisionero de Azkaban','J. K. Rowling','Salamandra','España','Fantasía','Un peligroso prisionero escapa de Azkaban y, según dicen, va tras Harry.','a189446f-4f5c-4292-9a12-c37c9e9ba617.jpg',489,313,10),
('9788408061441','El león, la bruja y el armario','C. S. Lewis','Destino','España','Fantasía','Cuatro hermanos cruzan un armario y llegan a Narnia, un reino bajo un invierno eterno impuesto por una bruja.','e23c580a-d1bc-42c7-9866-4d2bb66bf7e4.jpg',539,323,7),
('9788416090709','Juego de tronos','George R. R. Martin','Planeta DeAgostini','España','Fantasía','Las grandes casas de Poniente se disputan el Trono de Hierro mientras una amenaza antigua despierta al norte del Muro.','109ed847-fb64-44a0-ad7b-1235161e1d77.jpg',478,277,20),
('9788420471549','La historia interminable','Michael Ende','Alfaguara','México','Fantasía','Bastián se refugia en un libro misterioso y descubre que el reino de Fantasía necesita de él para salvarse de la Nada.','1c43d0b3-9159-4888-a1c4-0d0de994bf44.jpg',478,320,41),
('9788491420989','Alicia en el país de las maravillas','Lewis Carroll','Algar','España','Fantasía','Alicia sigue a un conejo blanco hasta un mundo absurdo donde nada obedece a la lógica.','2858b656-f859-4351-99b3-a42bb88ee13e.jpg',179,109,40),
('9788472540415','El sabueso de los Baskerville','Arthur Conan Doyle','Carroggio','España','Misterio','Sherlock Holmes investiga la leyenda de un perro monstruoso que acecha a una familia en los páramos de Devon.','88b5b720-00dc-494c-b5f6-93dd81acbca4.jpg',438,293,32),
('9788420712659','Estudio en escarlata','Arthur Conan Doyle','Anaya','España','Misterio','El primer caso de Sherlock Holmes y Watson: un asesinato en Londres con una palabra escrita en sangre.','b33cb1be-c560-44c5-b436-07a5ecceed7a.jpg',489,303,12),
('9788439527121','Diez negritos','Agatha Christie','Planeta DeAgostini','España','Misterio','Diez desconocidos son invitados a una isla y van muriendo uno a uno conforme a una antigua canción infantil.','12d7fcf4-b090-41e0-b8d4-299d9db72ed4.jpg',199,119,44),
('9788478713462','El código Da Vinci','Dan Brown','RBA','España','Misterio','Un simbologista descubre en el Louvre una pista que lo lleva tras un secreto guardado durante siglos.','7ce17063-f8cc-4eed-81f4-146bff48c4a3.jpg',429,253,25),
('9788408141471','La chica del tren','Paula Hawkins','Planeta','España','Misterio','Rachel observa cada día una casa desde el tren hasta que presencia algo que la implica en una desaparición.','a46db5c9-5a62-4ee2-b70c-981c3a4a7d46.jpg',169,108,11),
('9788423343218','Los hombres que no amaban a las mujeres','Stieg Larsson','Destino','España','Misterio','Un periodista y una hacker investigan la desaparición, hace cuarenta años, de la joven de una poderosa familia sueca.','d837a897-6136-479b-8584-055d19aeb917.jpg',439,255,16),
('9788420684734','El halcón maltés','Dashiell Hammett','Alianza Editorial','España','Misterio','El detective Sam Spade se ve envuelto en la búsqueda de una estatuilla codiciada por un grupo de criminales.','4ec7d86a-b77c-465c-90f3-7d9f9da507d2.jpg',358,226,20),
('9788467007756','Otra vuelta de tuerca','Henry James','Austral','España','Terror','Una institutriz cree que dos niños a su cargo están acechados por los fantasmas de antiguos criados.','6852e89c-ea4c-40be-9ee0-27e07c013115.jpg',419,281,10),
('9788415618683','La llamada de Cthulhu','H. P. Lovecraft','Alma','España','Terror','Relatos que revelan la existencia de antiguos seres cósmicos que la humanidad no debería conocer.','f5b8b64e-c331-4f6e-a1e5-10efb6e1e656.jpg',239,153,41),
('9788416365494','Cuentos de terror','Edgar Allan Poe','Mestas','España','Terror','Una selección de cuentos macabros que incluye El corazón delator, El gato negro y La caída de la casa Usher.','f8e427df-82ed-4e1e-a643-54032d403229.jpg',528,364,7),
('9788415083696','Orgullo y prejuicio','Jane Austen','Anaya','España','Romance','Elizabeth Bennet y el orgulloso señor Darcy deben superar sus prejuicios para reconocer lo que sienten.','fde2a651-6ebd-4697-a16b-b1ea321f39a1.jpg',329,194,17),
('9788499892412','Sentido y sensibilidad','Jane Austen','Alfaguara','México','Romance','Las hermanas Dashwood enfrentan el amor y las convenciones sociales tras quedar sin fortuna.','efb88a25-e2f3-4583-a22f-02c367e1ca73.jpg',238,150,35),
('9788446057482','Cumbres borrascosas','Emily Brontë','Akal','España','Romance','La pasión destructiva entre Heathcliff y Catherine marca a dos generaciones en los páramos de Yorkshire.','016b515f-f868-4a64-a3f6-ed73b1d5ea40.jpg',548,378,7),
('9788497941648','Anna Karénina','León Tolstói','Edimat','España','Romance','Anna abandona su matrimonio por un amor prohibido y enfrenta el rechazo de la alta sociedad rusa.','e7c95a2d-fcdc-42a1-84ad-c1976f5076aa.jpg',468,285,23),
('9788483467312','El amor en los tiempos del cólera','Gabriel García Márquez','Penguin Random House','México','Romance','Florentino Ariza espera más de cincuenta años para reencontrarse con el amor de su juventud.','914318dd-aa32-47d9-84b0-c77fb9a91fa0.jpg',508,315,24),
('9788447307999','Como agua para chocolate','Laura Esquivel','Booket','España','Romance','Tita expresa a través de la cocina el amor imposible que la tradición familiar le prohíbe.','2cca80e2-d09d-4263-b649-3ab7f12b2df3.jpg',588,353,37),
('9788440655530','Los puentes de Madison County','Robert James Waller','Atlántida','Argentina','Romance','Una ama de casa y un fotógrafo viven cuatro días de un amor que marcará el resto de sus vidas.','b164384e-43e8-4367-bbe2-de0263e56189.jpg',498,344,44),
('9788439720676','Cien años de soledad','Gabriel García Márquez','RBA','España','Narrativa','La historia de la familia Buendía en Macondo a lo largo de siete generaciones, entre lo real y lo fantástico.','de9dd330-a815-497c-aef8-a9251ef7d38e.jpg',188,109,26),
('9788432204814','Ficciones','Jorge Luis Borges','Emecé','Argentina','Narrativa','Cuentos de laberintos, bibliotecas infinitas y espejos que cuestionan la realidad y el tiempo.','f5046faf-d1eb-46f8-9b55-3fb42c3cbfc3.jpg',308,213,26),
('9788420613093','El aleph','Jorge Luis Borges','Losada','Argentina','Narrativa','Relatos en los que un punto del espacio contiene todos los puntos del universo, entre otras ideas vertiginosas.','9d5268fc-97bd-4dca-8468-5b7e04361a9a.jpg',258,152,8),
('9788467750904','Don Quijote de la Mancha','Miguel de Cervantes','Edaf','España','Narrativa','Un hidalgo enloquecido por los libros de caballerías sale al mundo con su escudero Sancho Panza a deshacer agravios.','027aea92-3b42-444f-8b97-a9a92810b2d2.jpg',549,335,35),
('9788401428418','La casa de los espíritus','Isabel Allende','Espasa','España','Narrativa','La saga de los Trueba, con clarividencias y pasiones, retrata la historia de Chile a lo largo de varias décadas.','43ebe39a-d645-4f69-95d0-86dbbe6b2ad8.jpg',598,347,17),
('9788419275271','El Principito','Antoine de Saint-Exupéry','Salamandra','España','Narrativa','Un aviador perdido en el desierto conoce a un pequeño príncipe que viaja de planeta en planeta.','2c214104-bb69-498a-9b23-15cbadf87bfa.jpg',488,327,26),
('9788418008122','Crimen y castigo','Fiódor Dostoievski','Alianza Editorial','España','Narrativa','Raskólnikov comete un asesinato convencido de su justificación y se enfrenta a su conciencia.','2111a957-e38c-4962-8a4c-e325fa2c1ccc.jpg',339,203,42),
('9788426418678','El viejo y el mar','Ernest Hemingway','Lumen','España','Narrativa','Un viejo pescador cubano libra una lucha de días con un enorme pez espada lejos de la costa.','30d52d0f-833a-41a0-9448-8047a40d0151.jpg',299,188,6),
('9788435010825','Los miserables','Victor Hugo','Edhasa','España','Narrativa','Jean Valjean busca redimirse en la Francia del siglo XIX mientras el inspector Javert lo persigue.','18bfe46f-b32e-40f9-822d-c7b9c407e8ca.jpg',459,285,26),
('9788408103370','Las flores del mal','Charles Baudelaire','Edaf','España','Poesía','Poemas que exploran la belleza, la decadencia y el spleen de la vida moderna en París.','41b5f780-aee4-46de-96a7-29b00815512c.jpg',549,346,41),
('9788449409219','Poeta en Nueva York','Federico García Lorca','Espasa','España','Poesía','Versos escritos durante la estancia de Lorca en Nueva York sobre la deshumanización de la gran ciudad.','980962b1-7109-4498-8067-4f2b4890d2b8.jpg',529,365,30),
('9788470395215','Romancero gitano','Federico García Lorca','Océano','México','Poesía','Poemas que mezclan la tradición andaluza, la muerte y el mundo gitano con imágenes inolvidables.','2f6d3976-2352-44d1-8b1f-711c6599ec7e.jpg',298,188,45),
('9788470022180','Rimas y leyendas','Gustavo Adolfo Bécquer','Acervo','España','Poesía','Las rimas del poeta sevillano sobre el amor, la poesía y la desilusión, junto a sus leyendas fantásticas.','664b39e8-2e14-4c19-9767-d5d4fdd6f70e.jpg',338,213,44),
('9788489715813','Hojas de hierba','Walt Whitman','Alba','España','Poesía','Un canto al individuo, a la naturaleza y a la democracia en el que Whitman celebra la vida entera.','28f93233-79d1-464d-9f53-1b4fe389da1f.jpg',489,333,13),
('9788432039669','Obra selecta','Sor Juana Inés de la Cruz','Planeta','España','Poesía','Los poemas de la monja novohispana, de Primero sueño a los sonetos sobre el amor y el desengaño.','df30ef77-ea0b-42f9-bc63-9d7625b7cfc7.jpg',158,101,34),
('9788491047087','El cuervo y otros poemas','Edgar Allan Poe','Alianza Editorial','España','Poesía','Una selección de poemas de Poe, de El cuervo a Annabel Lee, sobre la pérdida y la obsesión.','f4faf302-a0b7-4135-a32a-fd956e9c0be9.jpg',258,157,13),
('9788466362689','Homo Deus','Yuval Noah Harari','Debolsillo','España','Ensayo','Una reflexión sobre el futuro de la humanidad en la era de la inteligencia artificial y la biotecnología.','84b4e2c6-1c8e-41f6-a870-e2be4337ba2d.jpg',549,329,6),
('9788490745113','Meditaciones','Marco Aurelio','Alma','España','Ensayo','Los pensamientos del emperador romano sobre la virtud, la muerte y el deber, escritos para sí mismo.','648ba15f-543c-4f18-ba78-2ed3ebef2dbf.jpg',368,232,40),
('9788441409842','El arte de la guerra','Sun Tzu','Edaf','España','Ensayo','Un tratado militar chino del siglo V a. C. que se lee hoy como una guía de estrategia y liderazgo.','b6995e6e-b620-43db-888d-0554a1a67653.jpg',519,327,39),
('9788446020387','Bienvenidos al desierto de lo real','Slavoj Žižek','Akal','España','Ensayo','Reflexiones sobre el 11 de septiembre y la cultura contemporánea desde la filosofía y el psicoanálisis.','3bf86f0f-8a8a-4c8e-bee5-8ce430cac72d.jpg',358,243,45),
('9788427280854','Pinocho','Carlo Collodi','Molino','España','Infantil','Un muñeco de madera que cobra vida debe aprender a ser honesto para convertirse en un niño de verdad.','2b87dc62-6acd-49b0-a8d6-e8f77138ef59.jpg',168,104,27),
('9788484261346','Caperucita Roja y otros cuentos','Charles Perrault','Todolibro','España','Infantil','Los cuentos clásicos de Perrault: Caperucita Roja, El gato con botas, La Cenicienta y La Bella Durmiente.','3c71bcb6-a2b4-4a86-907f-43070d4fcfa8.jpg',338,199,22),
('9788491222354','Charlie y la fábrica de chocolate','Roald Dahl','Santillana','España','Infantil','Charlie gana un recorrido por la fábrica de chocolates del excéntrico señor Wonka.','60bd67ab-d26e-4c19-b8b1-6f4b6f6093f5.jpg',468,323,27),
('9788467940602','Las aventuras de Tom Sawyer','Mark Twain','Penguin Random House','México','Infantil','Las travesuras de un niño ingenioso a orillas del río Misisipi, con tesoros, cuevas y una fuga.','267b0b90-b175-4798-b7d3-68ff22c5e286.jpg',458,289,39),
('9788467048483','La isla del tesoro','Robert Louis Stevenson','Libros del Zorro Rojo','España','Infantil','Jim Hawkins parte con piratas en busca de un tesoro enterrado, entre traiciones y aventuras.','f2ea0f0e-fb06-4099-9e3d-b52d5a33f3b7.jpg',358,215,37),
('9788493881795','Pippi Calzaslargas','Astrid Lindgren','Blackie Books','España','Infantil','Una niña pelirroja, fuerte e independiente, vive sola con un mono y un caballo y desafía todas las reglas.','d18a2a35-44f6-43d4-b4b7-fcf8f4f64df4.jpg',418,259,34),
('9788402086952','Heidi','Johanna Spyri','Penguin Random House','México','Infantil','Una niña huérfana crece en los Alpes con su abuelo y descubre la libertad de la montaña.','2fbb6995-e5ad-4f83-85fe-9517512c926f.jpg',139,89,20),
('9788484838821','El mago de Oz','L. Frank Baum','Cátedra','España','Infantil','Dorothy llega a un mundo mágico y sigue el camino de baldosas amarillas con sus nuevos amigos para volver a casa.','92e03e64-7492-4650-bdc7-d55c285b2080.jpg',119,69,26),
('9788408245469','El jardín secreto','Frances Hodgson Burnett','Sushi Books','España','Infantil','Mary, una niña huérfana, descubre un jardín oculto que transforma la vida de quienes lo cuidan.','36d4ef4e-0f84-4f02-a497-8b091e94ce44.jpg',509,295,43),
('9788466747486','Veinte mil leguas de viaje submarino','Julio Verne','Anaya','España','Ciencia Ficción','El capitán Nemo y su submarino, el Nautilus, llevan a un profesor y sus compañeros por las profundidades del océano.','5cd4318e-ef40-4e7c-a4ae-af1a64b8b586.jpg',239,160,40),
('9788413379395','El hombre invisible','H. G. Wells','Verbum','España','Ciencia Ficción','Un científico descubre cómo volverse invisible y la locura va apoderándose de él mientras huye de un pueblo inglés.','d2224c4a-23d4-4e75-b24b-f41ab4ff2098.jpg',468,314,16),
('9788445004807','¿Sueñan los androides con ovejas eléctricas?','Philip K. Dick','Minotauro','España','Ciencia Ficción','Un cazador de recompensas persigue androides rebeldes en una Tierra devastada, en la novela que inspiró Blade Runner.','b2521193-6499-455f-a7cc-863a4ff3ef66.jpg',259,161,37),
('9788439280088','Cuentos de hadas','Hermanos Grimm','Everest','España','Fantasía','Una selección de los cuentos recogidos por los hermanos Grimm, de Hansel y Gretel a Blancanieves.','1f4c0d1e-b743-4351-a402-ae69e56b5805.jpg',228,155,15),
('9788423323944','Peter y Wendy','J. M. Barrie','Blume','España','Fantasía','La versión novelada de las aventuras de Peter Pan, los Niños Perdidos y el temible Capitán Garfio.','95e9db52-52b9-4e97-87f9-5d6b68b6630e.jpg',529,328,34),
('9788418637049','Coraline','Neil Gaiman','Salamandra','España','Fantasía','Coraline descubre una puerta hacia un mundo idéntico al suyo, pero donde su otra madre quiere quedarse con ella.','823f1855-c793-46df-bd7c-2e61d276ac99.jpg',498,309,31),
('9788448032135','Las crónicas de la Dragonlance','Margaret Weis','Timun Mas','España','Fantasía','Un grupo de héroes reúne las legendarias lanzas dragón para enfrentarse a la reina de la Oscuridad.','80decc45-a1cf-4c50-b4b0-b791a10ebff7.jpg',479,326,25),
('9788411310109','Las aventuras de Sherlock Holmes','Arthur Conan Doyle','Almuzara','España','Misterio','Doce casos del detective más famoso de Londres, narrados por su fiel amigo el doctor Watson.','da7317d6-7f63-47e0-91ac-7fd4f52ddd0b.jpg',419,285,38),
('9788421698518','Los crímenes de la calle Morgue','Edgar Allan Poe','Bruño','España','Misterio','El primer relato policíaco de la historia: Auguste Dupin resuelve un doble asesinato aparentemente imposible.','554a19ed-bc22-4d20-9eeb-b1cbc0145f46.jpg',349,223,13),
('9788466662482','El psicoanalista','John Katzenbach','Ediciones B','España','Misterio','Un psicoanalista recibe una carta donde le dan quince días para descubrir quién es su acosador o morirá.','39f263c9-1471-4f97-93fa-dcef63bb4b5d.jpg',309,182,23),
('9788499212678','El gato negro','Edgar Allan Poe','Octaedro','España','Terror','Un hombre atormentado por el alcohol y la culpa cuenta cómo un gato negro lo llevó a cometer un crimen.','3210c407-981d-495d-b697-c71b432d719c.jpg',408,282,12),
('9788415089681','El corazón delator','Edgar Allan Poe','Plutón Ediciones','España','Terror','Un asesino cree escuchar el latido del corazón de su víctima escondida bajo el suelo.','9a7cba0f-6280-4593-ad6f-37ae3a945daf.jpg',389,261,40),
('9788426434029','El fantasma de Canterville','Oscar Wilde','Unidad Editorial','España','Terror','Una familia estadounidense compra una mansión inglesa embrujada y no le tiene ningún miedo al fantasma.','069977d9-da2a-4cb9-9100-87f5858ec77f.jpg',148,95,27),
('9788429761221','El gran Gatsby','F. Scott Fitzgerald','Cátedra','España','Romance','Jay Gatsby organiza fiestas fastuosas con el único objetivo de recuperar al amor de su pasado.','16c23714-8c5a-4d8c-94e6-e8843c545971.jpg',398,231,40),
('9788466636650','Lo que el viento se llevó','Margaret Mitchell','Ediciones B','España','Romance','La historia de Scarlett O''Hara y su amor por Ashley durante la guerra de Secesión estadounidense.','df93ada7-1201-46a5-9981-555a42928d86.jpg',179,120,7),
('9788467781625','Mujercitas','Louisa May Alcott','Susaeta','España','Romance','Cuatro hermanas March crecen, sueñan y se enamoran en la Nueva Inglaterra de la guerra civil.','b0640062-2ec1-47f1-ac42-73671ff5db9b.jpg',338,223,12),
('9788437605623','La metamorfosis','Franz Kafka','Cátedra','España','Narrativa','Gregorio Samsa despierta convertido en un enorme insecto y su familia debe aprender a vivir con ello.','fccadc5e-57a8-4c41-a2f6-f7f4776fb7e5.jpg',469,291,11),
('9788417928896','Los hermanos Karamázov','Fiódor Dostoievski','Plutón Ediciones','España','Narrativa','Tres hermanos y su padre protagonizan una historia de pasión, fe y parricidio en la Rusia del siglo XIX.','a9991dca-ee58-47c1-85b8-ff23cbd30c20.jpg',398,243,10),
('9788432220128','Ulises','James Joyce','Seix Barral','España','Narrativa','Un día en Dublín, el 16 de junio de 1904, a través de las vidas de Leopold Bloom y Stephen Dedalus.','c4e0fde8-26fb-4b52-a182-f66c7d46e89c.jpg',348,226,6),
('9788422605355','Pantaleón y las visitadoras','Mario Vargas Llosa','Círculo de Lectores','España','Narrativa','Un capitán del ejército peruano organiza un servicio de visitadoras para los soldados de la selva.','828b0ec0-370e-436e-8c2b-3e859c8b1c07.jpg',399,259,40),
('9788447333790','El coronel no tiene quien le escriba','Gabriel García Márquez','Norma','Colombia','Narrativa','Un coronel retirado espera cada viernes una carta con su pensión que nunca llega.','92b829b1-83be-4c71-8fc0-355d51a09469.jpg',359,212,23),
('9788475228914','Antología poética','Federico García Lorca','Visor','España','Poesía','Una selección de la poesía de Lorca, del Romancero gitano al Llanto por Ignacio Sánchez Mejías.','3bd49b60-87fc-4d90-a72f-f1c05c367f80.jpg',528,333,11),
('9788441415119','Antología','Pablo Neruda','Edaf','España','Poesía','Una antología de la obra de Neruda con poemas de amor, política y naturaleza.','d60e1deb-4c8c-47f4-a82b-2982c48e3b1a.jpg',268,177,27),
('9788426428257','Poesía completa','Alejandra Pizarnik','Lumen','España','Poesía','Poemas de la poeta argentina sobre la soledad, el silencio y la muerte.','b649012d-972d-4f54-858b-b0510da0f4a4.jpg',368,221,17),
('9788489163652','La Divina Comedia','Dante Alighieri','Editores Mexicanos Unidos','México','Poesía','El viaje del poeta por el Infierno, el Purgatorio y el Paraíso, guiado por Virgilio y Beatriz.','87a61c6f-2160-4237-bd15-01df6ee78755.jpg',258,168,25),
('9788434411982','Ética para Amador','Fernando Savater','Ariel','España','Ensayo','Una introducción a la ética escrita como una carta de un padre a su hijo adolescente.','140fea71-6c24-45a2-a7c5-3a17eef783f4.jpg',449,274,27),
('9788437501697','Historia de la locura','Michel Foucault','Fondo de Cultura Económica','México','Ensayo','Un recorrido por la forma en que la sociedad ha tratado a los locos desde la Edad Media hasta la modernidad.','869f03f7-ff30-41d3-9e97-d6981c586f69.jpg',148,89,37),
('9788495311726','El contrato social','Jean-Jacques Rousseau','Mestas','España','Ensayo','La obra que sostiene que la legitimidad del poder proviene del acuerdo de los ciudadanos.','c6a0b0c7-c121-4a82-8630-a000f07d77b4.jpg',488,312,14),
('9788417181161','El príncipe','Nicolás Maquiavelo','Espasa','España','Ensayo','Un tratado sobre cómo conquistar y conservar el poder, escrito para un gobernante.','71095cf2-a427-4e55-8257-75bb0c623da6.jpg',529,349,10),
('9788415171614','La riqueza de las naciones','Adam Smith','Ediciones B','España','Ensayo','El texto fundacional de la economía clásica, sobre la división del trabajo y el libre mercado.','8ee66472-9509-4ec5-bdad-15357832ce65.jpg',138,95,39),
('9788483067017','El origen de las especies','Charles Darwin','Debate','España','Ensayo','La obra que expone la teoría de la evolución por selección natural.','56349c69-5776-4ad1-acb0-fcfeac49c608.jpg',578,358,36),
('9788476693926','Cuentos de la selva','Horacio Quiroga','Zig-Zag','Chile','Infantil','Cuentos con animales de la selva misionera, como La tortuga gigante y Las medias de los flamencos.','b082dd87-ba85-4f3c-a98a-0d58fff24199.jpg',209,132,36),
('9788402071866','Platero y yo','Juan Ramón Jiménez','Ediciones de Arte y Bibliofilia','España','Infantil','La poética historia de un poeta y su burrito Platero por los caminos de Moguer.','b09245d0-9c9a-4a4e-988b-c2dddb12f289.jpg',168,97,27),
('9788497862677','Los viajes de Gulliver','Jonathan Swift','Edimat','España','Infantil','Lemuel Gulliver llega a tierras de enanos, gigantes e islas voladoras en una sátira de la sociedad.','41702f18-f5f5-40cb-bf84-c9fdfeb23d04.jpg',278,175,28),
('9788427211667','Ana de las Tejas Verdes','L. M. Montgomery','RBA','España','Infantil','Una niña huérfana, imaginativa y pelirroja llega a una granja de la Isla del Príncipe Eduardo y lo cambia todo.','7186c264-931c-4f2b-8542-38454d87c944.jpg',278,186,27),
('9788424667801','El libro de la selva','Rudyard Kipling','La Galera','España','Infantil','Mowgli, un niño criado por lobos, aprende las leyes de la jungla con la ayuda de Baloo y Bagheera.','7c12419e-4309-416b-87b0-35ded5ae852e.jpg',299,194,14),
('9788417928650','Las aventuras de Huckleberry Finn','Mark Twain','Verbum','España','Infantil','Huck huye de su casa y baja por el Misisipi con Jim, un esclavo fugitivo, en un viaje de amistad y aventuras.','c1ad8977-5f66-4cf5-9287-4d7ea418fe0c.jpg',138,86,27);

insert into editorial (nombre, pais)
select distinct on (l.editorial) l.editorial, l.pais from _l l
where not exists (select 1 from editorial e where e.nombre = l.editorial);

insert into autor (nombre)
select distinct l.autor from _l l
where not exists (select 1 from autor a where a.nombre = l.autor);

insert into libro (isbn, titulo, editorial_id, categoria_id, precio_venta, precio_costo, stock_actual, stock_minimo, imagen_key, sinopsis)
select l.isbn, l.titulo, e.id, c.id, l.pv, l.pc, l.stock, 5, l.imagen_key, l.sinopsis
from _l l join editorial e on e.nombre = l.editorial join categoria c on c.nombre = l.categoria
on conflict (isbn) do nothing;

insert into libro_autor (libro_id, autor_id, rol)
select b.id, (select a.id from autor a where a.nombre = l.autor order by a.id limit 1), 'autor'
from _l l join libro b on b.isbn = l.isbn
on conflict do nothing;

insert into movimiento_inventario (libro_id, empleado_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo)
select b.id, (select id from empleado where usuario = 'admin1'), 'entrada', b.stock_actual, 0, b.stock_actual, 'Inventario inicial'
from libro b join _l l on l.isbn = b.isbn
where b.stock_actual > 0 and not exists (select 1 from movimiento_inventario m where m.libro_id = b.id);

insert into proveedor (nombre, contacto_nombre, email, telefono, condiciones_comerciales)
select v.n, v.c, v.e, v.t, v.k from (values
  ('Distribuidora Libros del Sureste','Marcela Ortiz','ventas@librosdelsureste.example.com','9999123456','Pago a 30 días. Descuento del 35% sobre precio de lista. Envío gratis en pedidos mayores a $5,000.'),
  ('Librerías Unidas de México','Iván Canché','pedidos@libunidas.example.com','9995556677','Pago a 15 días. Descuento del 30%. Devolución de ejemplares dañados en 10 días.'),
  ('Importadora Cervantes','Lucía Fernández','importaciones@cervantes.example.com','5559876543','Pago de contado con 38% de descuento. Entrega en 5 a 7 días hábiles.'),
  ('Casa del Libro Mayorista','Héctor Ramírez','hector@casadellibro.example.com','8187654321','Pago a 30 días. Descuento escalonado del 30 al 40% según volumen.'),
  ('Ediciones Horizonte','Valeria Montes','valeria@ed-horizonte.example.com','9993334455','Editorial independiente. Pago a 45 días y consignación de novedades.'),
  ('Grupo Distribuidor Ágora','Rodrigo Salas','pedidos@agora-distribucion.example.com','5551234567','Pago a 30 días. Descuento del 33%. Catálogo de infantiles y juveniles.')
) v(n, c, e, t, k)
where not exists (select 1 from proveedor p where p.nombre = v.n);

commit;
