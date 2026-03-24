import React from 'react';
import { XMarkIcon, InformationCircleIcon } from '@heroicons/react/24/solid';

interface KnowledgeGraphInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const Link: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="text-indigo-400 hover:text-indigo-300 underline"
  >
    {children}
  </a>
);

const SearchLink: React.FC<{ query: string; children: React.ReactNode }> = ({
  query,
  children,
}) => <Link href={`https://www.google.com/search?q=${encodeURIComponent(query)}`}>{children}</Link>;

const KnowledgeGraphInfoModal: React.FC<KnowledgeGraphInfoModalProps> = ({ isOpen, onClose }) => {
  const titleId = 'kg-info-modal-title';
  const descriptionId = 'kg-info-modal-description'; // Main content area

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-[70] transition-opacity duration-300 ease-in-out"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId} // Content area can be described by itself or a specific paragraph
    >
      <div className="bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-3xl h-[90vh] flex flex-col transform transition-all duration-300 ease-in-out scale-100">
        <div className="flex justify-between items-center mb-4 pb-4 border-b border-gray-700">
          <h2 id={titleId} className="text-xl font-semibold text-indigo-400 flex items-center">
            <InformationCircleIcon className="h-6 w-6 mr-2 text-blue-400" />
            About Knowledge Graphs
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-200"
            aria-label="Close knowledge graph information modal"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        <div
          id={descriptionId}
          className="text-sm text-gray-300 mb-4 overflow-y-auto flex-grow pr-2 custom-scrollbar"
        >
          <p className="mb-4">
            A <SearchLink query="knowledge graph">knowledge graph</SearchLink> is an organized
            representation of real-world entities and their relationships. It is typically stored in
            a graph database, which natively stores the relationships between data entities.
            Entities in a knowledge graph can represent objects, events, situations, or concepts.
            The relationships between these entities capture the context and meaning of how they are
            connected.
          </p>
          <p className="mb-4">
            A knowledge graph stores data and relationships alongside frameworks known as organizing
            principles. They can be thought of as rules or categories around the data that provide a
            flexible, conceptual structure to drive deeper data insights. The usefulness of a
            knowledge graph lies in the way it organizes the principles, data, and relationships to
            surface new knowledge for your user or business. The design is useful for many usage
            patterns, including real-time applications, search and discovery, and{' '}
            <SearchLink query="RAG knowledge graph">
              grounding generative AI for question-answering
            </SearchLink>
            .
          </p>
          <p className="mb-4">
            Sometimes, people overcomplicate the concept of a knowledge graph. You might hear about
            enterprise-wide structures that consolidate and connect information across data silos
            and various sources. While that does describe a knowledge graph (one that can underpin a
            data integration use case), it describes one with a wide scope. Thinking only in terms
            of bridging large datasets and multiple data sources can make creating and implementing
            knowledge graphs seem complicated and time-consuming. But knowledge graphs don’tneed to
            be broad or elaborate. You can{' '}
            <SearchLink query="build small knowledge graph">
              build one with a much smaller scope
            </SearchLink>{' '}
            to solve a use-case-specific problem.
          </p>

          <h3 className="text-lg font-semibold text-indigo-400 mt-6 mb-3">
            How Knowledge Graphs Work
          </h3>
          <p className="mb-4">
            You may have heard of knowledge graphs in the context of search engines. The{' '}
            <SearchLink query="Google Knowledge Graph">Google Knowledge Graph</SearchLink> changed
            how we search for and find information on the Web. It amasses facts about people,
            places, and things into an organized network of entities. When you do a Google search
            for information, it uses the connections between entities to surface the most relevant
            results in context, for example, in the box Google calls the “
            <SearchLink query="Google knowledge panel">knowledge panel</SearchLink>.”
          </p>
          <em className="block text-gray-400 italic my-3 text-xs">
            Image description: La sagrada familia: Google knowledge graph. The Google knowledge
            panel of La Sagrada Familia includes an image of the site, a map, a description,
            address, hours of operation, the architects who built it, its height, and more.
          </em>
          <p className="mb-4">
            The entities in the Google knowledge graph represent the world as we know it, marking a
            shift from “strings to things.” Behind this simple phrase is the profound concept of
            treating information on the web as entities rather than a bunch of text. Since
            information is organized as a network of entities, Google can tap into the collective
            intelligence of the knowledge graph to return results tailored to the meaning of your
            query rather than a simple keyword match.
          </p>

          <h3 className="text-lg font-semibold text-indigo-400 mt-6 mb-3">Key Characteristics</h3>
          <p className="mb-4">
            Now that you understand how knowledge graphs organize and access data with context,
            let’s look at the building blocks of a knowledge graph data model. The definition of
            knowledge graphs varies depending on whom you ask, but we can distill the essence into
            three key components: nodes, relationships, and organizing principles.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">Nodes</h4>
          <p className="mb-4">
            Nodes denote and store details about entities, such as people, places, objects, or
            institutions. Each node has a (or sometimes several) label to identify the node type and
            may optionally have one or more properties (attributes). Nodes are also sometimes called
            vertices.
          </p>
          <p className="mb-4">
            For example, the nodes in an e-commerce knowledge graph typically represent entities
            such as people (customers and prospects), products, and orders:
          </p>
          <em className="block text-gray-400 italic my-3 text-xs">
            Image description: Example of nodes in an e-commerce graph. (Shows 'Person', 'Product',
            'Order' nodes)
          </em>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">Relationships</h4>
          <p className="mb-4">
            Relationships link two nodes together: they show how the entities are related. Like
            nodes, each relationship has a label identifying the relationship type and may
            optionally have one or more properties. Relationships are also sometimes called edges.
          </p>
          <p className="mb-4">
            In the e-commerce example, relationships exist between the customer and order nodes,
            capturing the “placed order” relationship between customers and their orders:
          </p>
          <em className="block text-gray-400 italic my-3 text-xs">
            Image description: Relationship of a person to Order. (Shows 'Person' node linked to
            'Order' node via 'PLACED_ORDER' relationship)
          </em>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">Organizing Principle(s)</h4>
          <p className="mb-4">
            Organizing Principles are a framework, or schema, that organizes nodes and relationships
            according to fundamental concepts essential to the use cases at hand. Unlike many data
            designs, knowledge graphs easily incorporate multiple organizing principles.
          </p>
          <p className="mb-4">
            Organizing principles range from simple (product line -{'>'} product category -{'>'}{' '}
            product taxonomy) to complex (a complete business vocabulary that explains the data in
            the graph). Think of an organizing principle as a conceptual map or metadata layer
            overlaying the data and relationships in the graph.
          </p>
          <p className="mb-4">
            The model uses the same node-and-relationship structure as the rest of the knowledge
            graph to describe the organizing principles – which means you can write queries that
            draw from both instance data and organizing principles.
          </p>
          <p className="mb-4">
            In the e-commerce example, an organizing principle might be product types and
            categories:
          </p>
          <em className="block text-gray-400 italic my-3 text-xs">
            Image description: Organizing principle of a knowledge graph. (Shows product hierarchy
            like 'Electronics' -{'>'} 'Mobile Phones' -{'>'} 'Smartphone X')
          </em>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">What About Ontologies?</h4>
          <p className="mb-4">
            When learning about knowledge graphs, you might come across articles on ontologies and
            wonder where they fit in. An ontology is a formal specification of the concepts and the
            relationships between them for a given subject area; semantic networks are a common way
            to represent ontologies. Put simply, ontologies are a type of organizing principle.
          </p>
          <p className="mb-4">
            Ontologies can be complex and require a great deal of effort to define and maintain.
            When deciding whether an ontology is needed, it’s critical to consider the problems
            you’re trying to solve with a knowledge graph. In many cases, it won’tbe necessary. In
            the e-commerce example, using a product taxonomy as the organizing principle is
            sufficient for a product recommendation use case.
          </p>
          <p className="mb-4">
            Think of the knowledge graph as a growing, evolving system to simplify your design in
            the early stages and deliver value sooner. If you pick the right technology to implement
            your knowledge graph, you can expand and evolve the graph as your needs change. In this
            way, you can add ontologies when your use case requires them rather than forcing
            yourself to build them up-front.
          </p>

          <h3 className="text-lg font-semibold text-indigo-400 mt-6 mb-3">
            Knowledge Graph Example
          </h3>
          <p className="mb-4">
            Let’s see what a knowledge graph might look like. Below is a simple knowledge graph of
            the e-commerce example that shows nodes as circles and relationships between them as
            arrows. The organizing principles are also stored as nodes and relationships, so the
            illustration uses some color shading to show which nodes and relationships are the
            instance data and which are the organizing principles:
          </p>
          <em className="block text-gray-400 italic my-3 text-xs">
            Image description: Example of a knowledge graph. An example knowledge graph showing
            nodes as circles and relationships as arrows. The instance data and organizing
            principles are highlighted for display.
          </em>

          <h3 className="text-lg font-semibold text-indigo-400 mt-6 mb-3">
            Knowledge Graphs and Graph Databases
          </h3>
          <p className="mb-4">
            Creating a knowledge graph involves conceptually mapping the graph data model and then
            implementing it in a database. There are many databases to choose from, but choosing the
            right one can simplify the design process, speed up development and implementation, and
            make it easier to adapt to future changes and improvements.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">Property Graphs</h4>
          <p className="mb-4">
            Native property graph databases, such as <Link href="https://neo4j.com/">Neo4j</Link>,
            are a logical choice for implementing knowledge graphs. They natively store information
            as nodes, relationships, and properties, allowing for an intuitive{' '}
            <SearchLink query="graph visualization">visualization</SearchLink> of highly
            interconnected data structures. The physical database matches the conceptual data model,
            making designing and developing the knowledge graph easier. When you use property
            graphs, you get:
          </p>
          <ul className="list-disc list-inside mb-4 pl-4 space-y-1">
            <li>
              <strong>Simplicity and ease of design:</strong> Property graphs allow for
              straightforward data modeling when designing the knowledge graph. Because the
              conceptual and physical models are very similar (often the same), the transition from
              design to implementation is more straightforward (and easy to explain to non-technical
              users).
            </li>
            <li>
              <strong>Flexibility:</strong> It’s easy to add new data, properties, relationship
              types, and organizing principles without extensive refactoring or code rewrites. As
              needs change, you can iterate and incrementally expand the knowledge graph’s data,
              relationships, and organization.
            </li>
            <li>
              <strong>Performance:</strong> Property graphs offer superior query performance
              compared to alternatives like RDF databases or relational databases, especially for
              complex traversals and many-to-many relationships. This performance comes from storing
              the relationships between entities directly in the database rather than re-generating
              them using joins in queries. A native property graph database traverses relationships
              by following pointers in memory, making queries that traverse even complex chains of
              many relationships very fast.
            </li>
            <li>
              <strong>Developer-friendly Code:</strong> Property graphs support an intuitive and
              expressive ISO query language standard,{' '}
              <Link href="https://www.gqlstandards.org/">GQL</Link>, which means you have less code
              to write, debug, and maintain than SQL or SPARQL. Neo4j’s Cypher is the most widely
              used implementation of GQL.
            </li>
          </ul>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            Property Graph Vs. Triple Stores (RDF)
          </h4>
          <p className="mb-4">
            People sometimes think of{' '}
            <SearchLink query="property graphs vs triple stores">property graphs</SearchLink> and
            triple stores as equally viable options for building a knowledge graph, but triple
            stores (also known as RDF databases) have considerable disadvantages.
          </p>
          <p className="mb-4">
            Based on the Resource Description Framework (RDF), triple stores use a granular approach
            to design and storage. Triple stores express all data in the form of
            subject-predicate-object “triples.” This model does not support relationships with
            properties or multiple same-typed relationships between entities. To accommodate
            real-world use cases, you will need to implement workarounds. Common workarounds include
            turning relationships into objects (called reification) or using singleton properties to
            capture properties using extra “type-of” relationships. These workarounds mean larger
            databases, additional complexity in the physical model, and poor query performance.
          </p>
          <p className="mb-4">
            Because reification and singleton properties force tough decisions about the design up
            front, triple stores don’t lend themselves to solving real-world problems that involve
            messy data domains. Knowledge graphs built on a triple store are more challenging to
            design, time-consuming to implement, and difficult to change.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            Property Graph Vs. Relational Databases
          </h4>
          <p className="mb-4">
            Relational databases and other non-native graph approaches suffer similar design
            friction. Neither relational nor document databases store relationships – they must be
            synthesized at runtime with joins or value lookups in query code. Since the
            relationships reside in the code rather than with the dataset, each application and data
            use must have its own implementation. SQL (the relational database query language)
            forces you to define every join in the query itself. As a result, the knowledge graph
            becomes more difficult to manage and yields poor runtime performance as the number of
            relationships expands.
          </p>

          {/* New GRAG Section Start */}
          <h3 className="text-lg font-semibold text-indigo-400 mt-6 mb-3">
            Graph RAG (GRAG): Enhancing Retrieval with Knowledge Graphs
          </h3>
          <p className="mb-4">
            <SearchLink query="GraphRAG">Graph RAG (GRAG)</SearchLink> is an advanced technique that
            leverages knowledge graphs to significantly improve the performance of Retrieval
            Augmented Generation (RAG) systems. It enhances information retrieval by utilizing the
            structured and interconnected data within a knowledge graph, leading to more accurate
            and contextually relevant responses from Large Language Models (LLMs).
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            How GRAG Enhances Standard RAG
          </h4>
          <p className="mb-4">
            GRAG introduces additional steps to the conventional RAG workflow, augmenting how
            results are retrieved and filtered before being passed as context to an LLM. Key
            enhancements include:
          </p>
          <ul className="list-disc list-inside mb-4 pl-4 space-y-1">
            <li>
              <strong>Graph Embeddings:</strong> Utilizing entities (like part numbers or process
              references) captured in documents to compute graph embeddings alongside traditional
              document embeddings. This helps in understanding meaningful connections and reducing
              noise from extensive documents.
            </li>
            <li>
              <strong>Contextual Filtering:</strong> Enabling the filtering of search results based
              on user context (e.g., department) and specific entities identified within their
              query.
            </li>
            <li>
              <strong>Dynamic Ranking:</strong> Allowing for the boosting or demoting of search
              results based on contextual relevance and the entities involved, further refining the
              information provided to the LLM.
            </li>
          </ul>
          <p className="mb-4">
            The primary goal of these enhancements is to retrieve the most pertinent context,
            enabling the LLM to generate higher-quality answers that take structured information
            into account.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            The GRAG Flow: A Quick Overview
          </h4>
          <p className="mb-2">GRAG typically involves the following stages:</p>
          <ol className="list-decimal list-inside mb-4 pl-4 space-y-2">
            <li>
              <strong>Preprocess Data and Build the Knowledge Graph (Index Time):</strong>
              <ul className="list-disc list-inside ml-6 mt-1 space-y-1 text-gray-400">
                <li>
                  Preprocess unstructured text (including chunking) and integrate it into the graph.
                  Employ{' '}
                  <SearchLink query="Named Entity Recognition (NER)">
                    Named Entity Recognition (NER)
                  </SearchLink>{' '}
                  to extract entities, references, and relationships.
                </li>
                <li>
                  Incorporate structured data (e.g., machine references) into the knowledge graph.
                </li>
                <li>
                  Establish connections between structured data, texts, and extracted entities
                  within the knowledge graph, mapping the relationships between documents and other
                  data points.
                </li>
                <li>Train document embedding models on the unstructured text.</li>
                <li>
                  Train graph embedding models on the structure of objects linked to text in the
                  graph (e.g., using libraries like{' '}
                  <SearchLink query="Catalyst graph embedding library">Catalyst</SearchLink>).
                </li>
              </ul>
            </li>
            <li>
              <strong>Process the User Question (Query Time):</strong>
              <ul className="list-disc list-inside ml-6 mt-1 space-y-1 text-gray-400">
                <li>
                  Analyze the user's query to identify key entities and references for filtering
                  potential documents.
                </li>
                <li>Encode the question text using document embedding models.</li>
                <li>
                  Encode the connections to objects related to the document using graph embedding
                  models.
                </li>
              </ul>
            </li>
            <li>
              <strong>Retrieve and Filter Context (Query Time):</strong>
              <ul className="list-disc list-inside ml-6 mt-1 space-y-1 text-gray-400">
                <li>
                  Combine graph and document embeddings to perform a vector search for the most
                  relevant candidate results (e.g., using libraries like{' '}
                  <SearchLink query="HNSW vector search library">HNSW</SearchLink>).
                </li>
                <li>
                  Filter these candidates using the graph's structure, considering user context and
                  entities extracted from the query.
                </li>
                <li>
                  Further refine candidates by boosting or demoting them based on their connections
                  within the graph.
                </li>
              </ul>
            </li>
            <li>
              <strong>Generate the Answer (Query Time):</strong>
              <ul className="list-disc list-inside ml-6 mt-1 space-y-1 text-gray-400">
                <li>
                  Provide the user's query and the refined context (top results/chunks) to an LLM.
                </li>
                <li>
                  Return the LLM-generated response to the user, ideally including references to the
                  source documents for transparency and trustworthiness.
                </li>
              </ul>
            </li>
          </ol>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">The Impact of GRAG</h4>
          <p className="mb-4">
            Implementing a GRAG system involves setting up a knowledge graph, extracting entities,
            training additional models, and adding sophisticated filtering logic. However, the
            improvements in response quality often justify the effort. By significantly enhancing
            the context provided to the LLM, GRAG leads to more accurate and contextually rich
            answers.
          </p>
          <p className="mb-4">
            For instance, in projects comparing GRAG to naive RAG on large sets of proprietary
            technical documents, GRAG has shown substantial improvements in retrieval performance
            (e.g., measured by NDCG scores, jumping from 29 to 67 for top 10 documents in one case).
            Such improvements are often validated by expert users, underscoring the value of GRAG
            for complex information retrieval tasks.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">Summary of GRAG</h4>
          <p className="mb-4">
            In essence, GRAG enhances traditional RAG by deeply integrating pre-processing
            techniques and the structural richness of a knowledge graph. This allows systems to
            effectively handle complex relationships within enterprise data, thereby improving
            document retrieval, the quality of context provided to LLMs, and ultimately, the
            accuracy and relevance of generated answers. The synergy between LLMs and knowledge
            graphs, including the potential for LLMs to assist in building knowledge graphs,
            continues to be an exciting area of development.
          </p>
          {/* New GRAG Section End */}

          <h3 className="text-lg font-semibold text-indigo-400 mt-6 mb-3">
            Knowledge Graph Use Cases
          </h3>
          <p className="mb-4">
            Knowledge graphs offer a powerful tool for storing and organizing data to enable a more
            sophisticated understanding of that data. To understand how companies have done this,
            let’s look at examples of using knowledge graphs to tackle particular problems. Though
            not a comprehensive list of use cases, it’s a set of concrete examples demonstrating
            knowledge graphs in real-world applications.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            Generative AI for Enterprise Search Applications
          </h4>
          <p className="mb-4">
            In{' '}
            <SearchLink query="generative AI knowledge graph">
              generative AI applications
            </SearchLink>
            , knowledge graphs capture and organize key domain-specific or proprietary company
            information. Knowledge graphs are not limited to structured data; they can handle less
            organized data as well.
          </p>
          <p className="mb-4">
            <SearchLink query="GraphRAG">GraphRAG</SearchLink>, a technique that grounds large
            language models with knowledge graphs, is emerging as the foundation of AI applications
            that use proprietary domain data (these are known as RAG applications). A knowledge
            graph grounding increases response accuracy and improves explainability with the context
            provided by data relationships. Industry leaders{' '}
            <SearchLink query="Deloitte knowledge graphs GenAI">such as Deloitte</SearchLink>{' '}
            highlight the critical role of knowledge graphs for building enterprise-grade GenAI.
            Gartner places knowledge graphs having a “high mass,” being an impactful technology for
            GenAI today:
          </p>
          <em className="block text-gray-400 italic my-3 text-xs">
            Image description: This Impact Radar from Gartner highlights knowledge graphs as a
            high-impact technology within the Generative AI landscape. (Credit: Gartner)
          </em>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            Fraud Detection and Analytics in Financial Services, Banking, and Insurance
          </h4>
          <p className="mb-4">
            In{' '}
            <SearchLink query="Fraud Detection and Analytics knowledge graph">
              Fraud Detection and Analytics
            </SearchLink>
            , the knowledge graph represents a network of transactions, their participants, and
            relevant information about them. Companies can use this knowledge graph to quickly
            identify suspicious activity, investigate suspected fraud, and evolve their knowledge
            graph to keep up with changing fraud patterns. Algorithms such as pathfinding and
            community detection provide key signals to machine learning algorithms that can uncover
            more sophisticated fraud networks.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">Master Data Management</h4>
          <p className="mb-4">
            In{' '}
            <SearchLink query="Master Data Management knowledge graph">
              Master Data Management
            </SearchLink>{' '}
            (e.g., for Customer 360 use cases), the knowledge graph provides an organized, resolved
            (i.e., “de-duped”), and comprehensive database of a company’s customers and the
            company’s interactions with them.
          </p>
          <p className="mb-4">
            This organized view of customers is especially important for companies with multiple
            divisions or applications interacting with customers. Without a knowledge graph, it can
            be difficult or impossible to obtain an accurate view of the customer. A knowledge graph
            links customer behaviors across multiple applications through an organizing principle
            that identifies them as coming from the same customer.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">Supply Chain Management</h4>
          <p className="mb-4">
            In{' '}
            <SearchLink query="Supply Chain Management knowledge graph">
              Supply Chain Management
            </SearchLink>
            , a knowledge graph represents the network of suppliers, raw materials, products, and
            logistics that work together to supply a company’s operations and customers. This
            end-to-end supply chain visibility allows managers to identify weak points and predict
            where disruptions may occur. Graph algorithms such as{' '}
            <SearchLink query="graph shortest path algorithm">shortest path</SearchLink> optimize
            the supply chain in real time by finding the most direct route between A and B.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            Investigative Journalism
          </h4>
          <p className="mb-4">
            In{' '}
            <SearchLink query="Investigative Journalism knowledge graph">
              Investigative Journalism
            </SearchLink>
            , knowledge graphs capture key entities (companies, people, bank accounts, etc.) and
            activities under investigation. Organizing these entities in relation to one another
            makes it possible to find hidden patterns, such as distant relationships between
            entities that shouldn’t be present.
          </p>
          <p className="mb-4">
            Investigators may use techniques such as entity resolution to reveal entities hiding
            behind fake or shell identities to mask their activities. Algorithms like community
            detection and link prediction also provide insight and areas for further investigation.
          </p>

          <h4 className="text-md font-semibold text-gray-200 mt-4 mb-2">
            Drug Discovery in Healthcare Research
          </h4>
          <p className="mb-4">
            Knowledge graphs store information about the research subject in{' '}
            <SearchLink query="knowledge graph medical research">
              medical and other research use cases
            </SearchLink>
            . For example, the knowledge graph could have protein and genome sequences together with
            environmental and chemical data, revealing intricate patterns and expanding our
            knowledge of proteins.
          </p>

          <h3 className="text-lg font-semibold text-indigo-400 mt-6 mb-3">
            Getting Started With Knowledge Graphs
          </h3>
          <p className="mb-4">
            Knowledge graphs are organized representations of real-world entities and their
            relationships, overlaid with one or more organizing principles that frame the
            information in context to drive insight from the data. Knowledge graphs underpin
            insightful applications and artificial intelligence solutions across many use cases.
          </p>
        </div>
        <div className="mt-auto pt-4 border-t border-gray-700 flex justify-end">
          <button
            onClick={onClose}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 px-4 rounded-md transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default KnowledgeGraphInfoModal;
