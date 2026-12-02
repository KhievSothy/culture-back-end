const openapi = {
  openapi: "3.0.3",
  info: {
    title: "Cultural Heritage API",
    version: "1.0.0",
    description: "API documentation for the Cultural Heritage Management System.",
    license: {
      name: "Apache 2.0",
      url: "https://www.apache.org/licenses/LICENSE-2.0.html",
    },
  },
  servers: [
    {
      url: "/",
      description: "Current API server",
    },
  ],
  tags: [
    { name: "Authentication" },
    { name: "Files" },
    { name: "Artifacts" },
    { name: "Historical Sites" },
    { name: "Lost Artifacts" },
    { name: "Users" },
    { name: "Organization Units" },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Enter your JWT token.",
      },
    },
    schemas: {
      Art: {
        type: "object",
        required: ["title", "category", "description"],
        properties: {
          title: { type: "string" },
          category: { type: "string" },
          description: { type: "string" },
          createdDate: { type: "string", format: "date-time" },
        },
      },
      Login: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string" },
        },
      },
      CreateUser: {
        type: "object",
        required: [
          "username",
          "firstname",
          "lastname",
          "email",
          "password",
        ],
        properties: {
          username: { type: "string" },
          firstname: { type: "string" },
          lastname: { type: "string" },
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 8 },
          role: {
            type: "string",
            enum: ["registrar", "reviewer", "administrator", "management"],
            default: "registrar",
          },
          provinceId: {
            type: "string",
            nullable: true,
            description: "Required for registrar and reviewer. Null for administrator and management.",
          },
          dateOfBirth: {
            type: "string",
            format: "date",
          },
        },
      },
      UpdateUser: {
        type: "object",
        properties: {
          username: { type: "string" },
          firstname: { type: "string" },
          lastname: { type: "string" },
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 8 },
          role: {
            type: "string",
            enum: ["registrar", "reviewer", "administrator", "management"],
          },
          provinceId: {
            type: "string",
            nullable: true,
          },
          dateOfBirth: {
            type: "string",
            format: "date",
          },
        },
      },
      UpdateUserStatus: {
        type: "object",
        required: ["isActive"],
        properties: {
          isActive: { type: "boolean" },
        },
      },
      Message: {
        type: "object",
        properties: {
          message: { type: "string" },
        },
      },
      Error: {
        type: "object",
        properties: {
          message: { type: "string" },
        },
      },
    },
  },
  paths: {},
};

const jsonBody = (schema) => ({
  required: true,
  content: {
    "application/json": {
      schema: schema || {
        type: "object",
        additionalProperties: true,
      },
    },
  },
});

const standardResponses = {
  "200": { description: "Successful operation." },
  "400": { description: "Invalid request." },
  "401": { description: "Authentication required or invalid token." },
  "404": { description: "Resource not found." },
  "500": { description: "Internal server error." },
};

function crudPaths(path, tag, schemaName) {
  const schema = { $ref: `#/components/schemas/${schemaName}` };

  return {
    [path]: {
      get: {
        tags: [tag],
        summary: `Get all ${tag.toLowerCase()}`,
        security: [{ BearerAuth: [] }],
        responses: standardResponses,
      },
      post: {
        tags: [tag],
        summary: `Create ${tag.toLowerCase().replace(/s$/, "")}`,
        security: [{ BearerAuth: [] }],
        requestBody: jsonBody(schema),
        responses: {
          ...standardResponses,
          "201": { description: "Resource created successfully." },
        },
      },
    },
    [`${path}/{id}`]: {
      parameters: [
        {
          name: "id",
          in: "path",
          required: true,
          schema: { type: "string" },
          description: "Resource ID.",
        },
      ],
      get: {
        tags: [tag],
        summary: `Get ${tag.toLowerCase()} by ID`,
        security: [{ BearerAuth: [] }],
        responses: standardResponses,
      },
      put: {
        tags: [tag],
        summary: `Update ${tag.toLowerCase()}`,
        security: [{ BearerAuth: [] }],
        requestBody: jsonBody({
          type: "object",
          additionalProperties: true,
        }),
        responses: standardResponses,
      },
      delete: {
        tags: [tag],
        summary: `Delete ${tag.toLowerCase()}`,
        security: [{ BearerAuth: [] }],
        responses: standardResponses,
      },
    },
  };
}

// Authentication
openapi.paths["/auth/login"] = {
  post: {
    tags: ["Authentication"],
    summary: "User login",
    requestBody: jsonBody({ $ref: "#/components/schemas/Login" }),
    responses: standardResponses,
  },
};

// JWT-protected CRUD resources
Object.assign(openapi.paths, crudPaths("/artifacts", "Artifacts", "Art"));

// Files
openapi.paths["/files/upload-single"] = {
  post: {
    tags: ["Files"],
    summary: "Upload a single file",
    security: [{ BearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["file"],
            properties: {
              file: { type: "string", format: "binary" },
            },
          },
        },
      },
    },
    responses: standardResponses,
  },
};

openapi.paths["/files/upload-multiple"] = {
  post: {
    tags: ["Files"],
    summary: "Upload multiple files",
    security: [{ BearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["files"],
            properties: {
              files: {
                type: "array",
                items: { type: "string", format: "binary" },
              },
            },
          },
        },
      },
    },
    responses: standardResponses,
  },
};

openapi.paths["/files/getallfile"] = {
  get: {
    tags: ["Files"],
    summary: "Get all uploaded files",
    security: [{ BearerAuth: [] }],
    responses: standardResponses,
  },
};

openapi.paths["/files/{id}"] = {
  delete: {
    tags: ["Files"],
    summary: "Delete a file",
    security: [{ BearerAuth: [] }],
    parameters: [
      {
        name: "id",
        in: "path",
        required: true,
        schema: { type: "string" },
      },
    ],
    responses: standardResponses,
  },
};

// Historical sites
openapi.paths["/sites"] = {
  get: {
    tags: ["Historical Sites"],
    summary: "Get all historical sites",
    responses: standardResponses,
  },
  post: {
    tags: ["Historical Sites"],
    summary: "Create a historical site",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody(),
    responses: standardResponses,
  },
};

openapi.paths["/sites/enabled"] = {
  get: {
    tags: ["Historical Sites"],
    summary: "Get enabled historical sites",
    responses: standardResponses,
  },
};

openapi.paths["/sites/{id}"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
    },
  ],
  get: {
    tags: ["Historical Sites"],
    summary: "Get a historical site by ID",
    responses: standardResponses,
  },
  put: {
    tags: ["Historical Sites"],
    summary: "Update a historical site",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody(),
    responses: standardResponses,
  },
  delete: {
    tags: ["Historical Sites"],
    summary: "Delete a historical site",
    security: [{ BearerAuth: [] }],
    responses: standardResponses,
  },
};

openapi.paths["/sites/{id}/upload"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
    },
  ],
  post: {
    tags: ["Historical Sites"],
    summary: "Upload images for a historical site (maximum 20 images, 5 MB each)",
    security: [{ BearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["images"],
            properties: {
              images: {
                type: "array",
                maxItems: 20,
                items: { type: "string", format: "binary" },
              },
            },
          },
        },
      },
    },
    responses: standardResponses,
  },
  delete: {
    tags: ["Historical Sites"],
    summary: "Delete an image from a historical site",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody({
      type: "object",
      properties: {
        imagePath: { type: "string" },
      },
    }),
    responses: standardResponses,
  },
};

// Lost artifacts
openapi.paths["/lost_artifacts"] = {
  get: {
    tags: ["Lost Artifacts"],
    summary: "Get all lost artifacts",
    parameters: [
      { name: "join", in: "query", schema: { type: "string" } },
      { name: "title", in: "query", schema: { type: "string" } },
      { name: "objectype", in: "query", schema: { type: "string" } },
      { name: "period", in: "query", schema: { type: "string" } },
      { name: "style", in: "query", schema: { type: "string" } },
    ],
    responses: standardResponses,
  },
  post: {
    tags: ["Lost Artifacts"],
    summary: "Create a lost artifact",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody(),
    responses: standardResponses,
  },
};

openapi.paths["/lost_artifacts/enabled"] = {
  get: {
    tags: ["Lost Artifacts"],
    summary: "Get enabled lost artifacts",
    responses: standardResponses,
  },
};

openapi.paths["/lost_artifacts/{id}"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
    },
  ],
  get: {
    tags: ["Lost Artifacts"],
    summary: "Get a lost artifact by ID",
    responses: standardResponses,
  },
  put: {
    tags: ["Lost Artifacts"],
    summary: "Update a lost artifact",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody(),
    responses: standardResponses,
  },
  delete: {
    tags: ["Lost Artifacts"],
    summary: "Delete a lost artifact",
    security: [{ BearerAuth: [] }],
    responses: standardResponses,
  },
};

openapi.paths["/lost_artifacts/{id}/upload"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
    },
  ],
  post: {
    tags: ["Lost Artifacts"],
    summary: "Upload an image for a lost artifact (5 MB maximum)",
    security: [{ BearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["image"],
            properties: {
              image: { type: "string", format: "binary" },
            },
          },
        },
      },
    },
    responses: standardResponses,
  },
  delete: {
    tags: ["Lost Artifacts"],
    summary: "Delete an image from a lost artifact",
    security: [{ BearerAuth: [] }],
    responses: standardResponses,
  },
};

// Administrator-only User Management APIs

openapi.paths["/users"] = {
  get: {
    tags: ["Users"],
    summary: "List and search user accounts",
    description: "Administrator access required.",
    security: [{ BearerAuth: [] }],
    parameters: [
      {
        name: "search",
        in: "query",
        schema: { type: "string" },
      },
      {
        name: "role",
        in: "query",
        schema: {
          type: "string",
          enum: ["registrar", "reviewer", "administrator", "management"],
        },
      },
      {
        name: "provinceId",
        in: "query",
        schema: { type: "string" },
      },
      {
        name: "isActive",
        in: "query",
        schema: { type: "boolean" },
      },
      {
        name: "page",
        in: "query",
        schema: { type: "integer", default: 1 },
      },
      {
        name: "limit",
        in: "query",
        schema: { type: "integer", default: 20 },
      },
    ],
    responses: standardResponses,
  },
  post: {
    tags: ["Users"],
    summary: "Create a user account",
    description: "Administrator access required. Password will be securely hashed.",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody({
      $ref: "#/components/schemas/CreateUser",
    }),
    responses: {
      ...standardResponses,
      "201": { description: "User account created successfully." },
      "409": { description: "Username or email already exists." },
    },
  },
};

openapi.paths["/users/{id}"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
      description: "User account ID.",
    },
  ],
  get: {
    tags: ["Users"],
    summary: "Get a user account by ID",
    security: [{ BearerAuth: [] }],
    responses: standardResponses,
  },
  patch: {
    tags: ["Users"],
    summary: "Update a user account",
    description: "Administrator access required. Password is optional.",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody({
      $ref: "#/components/schemas/UpdateUser",
    }),
    responses: {
      ...standardResponses,
      "409": { description: "Duplicate username/email or last Administrator protection." },
    },
  },
};

openapi.paths["/users/{id}/status"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
    },
  ],
  patch: {
    tags: ["Users"],
    summary: "Activate or deactivate a user account",
    description: "Administrator access required. Cannot deactivate the last active Administrator.",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody({
      $ref: "#/components/schemas/UpdateUserStatus",
    }),
    responses: {
      ...standardResponses,
      "409": { description: "Cannot deactivate the last active Administrator." },
    },
  },
};

// ==========================================
// Organization Units Management APIs
// Administrator access required
// ==========================================

openapi.paths["/organization-units"] = {
  get: {
    tags: ["Organization Units"],
    summary: "List and search organizational units",
    description: "Returns active organizational units by default. Administrator access required.",
    security: [{ BearerAuth: [] }],
    parameters: [
      {
        name: "includeInactive",
        in: "query",
        schema: { type: "boolean", default: false },
        description: "Set true to include inactive units."
      },
      {
        name: "unitType",
        in: "query",
        schema: { type: "string" },
        description: "Filter by organizational unit type."
      },
      {
        name: "parentUnit",
        in: "query",
        schema: { type: "string" },
        description: "Filter by parent unit ID. Use 'null' for top-level units."
      },
      {
        name: "search",
        in: "query",
        schema: { type: "string" },
        description: "Search by code, English name, Khmer name, or unit type."
      }
    ],
    responses: standardResponses
  },

  post: {
    tags: ["Organization Units"],
    summary: "Create an organizational unit",
    description: "Administrator access required.",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody({
      type: "object",
      required: ["code", "name_en", "unitType"],
      properties: {
        code: { type: "string", example: "GDA" },
        name_en: { type: "string", example: "General Department of Heritage" },
        name_km: { type: "string", example: "អគ្គនាយកដ្ឋានបេតិកភណ្ឌ" },
        unitType: { type: "string", example: "general_department" },
        parentUnit: {
          type: "string",
          nullable: true,
          description: "Parent organizational unit ID."
        },
        description: { type: "string" },
        sortOrder: { type: "integer", minimum: 0, default: 0 }
      }
    }),
    responses: {
      ...standardResponses,
      "201": { description: "Organization unit created successfully." },
      "409": { description: "Organization unit code already exists." }
    }
  }
};

openapi.paths["/organization-units/{id}"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
      description: "Organization unit ID."
    }
  ],

  get: {
    tags: ["Organization Units"],
    summary: "Get an organizational unit by ID",
    security: [{ BearerAuth: [] }],
    responses: standardResponses
  },

  patch: {
    tags: ["Organization Units"],
    summary: "Update an organizational unit",
    description: "Only supplied fields will be updated. Administrator access required.",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody({
      type: "object",
      properties: {
        code: { type: "string" },
        name_en: { type: "string" },
        name_km: { type: "string" },
        unitType: { type: "string" },
        parentUnit: {
          type: "string",
          nullable: true
        },
        description: { type: "string" },
        sortOrder: { type: "integer", minimum: 0 }
      }
    }),
    responses: {
      ...standardResponses,
      "409": { description: "Organization unit code already exists." }
    }
  }
};

openapi.paths["/organization-units/{id}/status"] = {
  parameters: [
    {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
      description: "Organization unit ID."
    }
  ],

  patch: {
    tags: ["Organization Units"],
    summary: "Activate or deactivate an organizational unit",
    description: "Cannot deactivate a unit that has active child units or assigned users.",
    security: [{ BearerAuth: [] }],
    requestBody: jsonBody({
      type: "object",
      required: ["isActive"],
      properties: {
        isActive: { type: "boolean", example: true }
      }
    }),
    responses: {
      ...standardResponses,
      "409": {
        description: "Cannot deactivate a unit with active child units or assigned users."
      }
    }
  }
};

module.exports = openapi;
